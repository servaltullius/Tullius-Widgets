function Require-Command {
  param([string]$Name)
  if (-not (Get-ResolvedCommand $Name)) {
    throw "Required command not found: $Name"
  }
}

function Get-ResolvedCommand {
  param([string]$Name)

  foreach ($candidate in @("$Name.cmd", "$Name.bat", "$Name.exe", $Name)) {
    $command = Get-Command $candidate -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($command) {
      if ($command.Path) {
        return $command.Path
      }
      return $command.Source
    }
  }

  return $null
}

function Test-CommandAvailable {
  param([string]$Name)
  return $null -ne (Get-ResolvedCommand $Name)
}

function Test-WindowsCommandAvailable {
  param([string]$Name)

  if (-not (Get-Command "cmd.exe" -ErrorAction SilentlyContinue)) {
    return $false
  }

  $bootstrapLocation = if ($env:SystemRoot -and (Test-Path $env:SystemRoot)) {
    $env:SystemRoot
  } elseif ($env:SystemDrive) {
    "$($env:SystemDrive)\"
  } else {
    "C:\"
  }

  Push-Location $bootstrapLocation
  try {
    & cmd.exe /d /s /c "where $Name >nul 2>nul"
    return $LASTEXITCODE -eq 0
  }
  finally {
    Pop-Location
  }
}

function Get-WindowsXmakeCommand {
  if (Test-WindowsCommandAvailable "xmake") {
    return "xmake"
  }

  $candidates = @()
  if ($env:ProgramFiles) {
    $candidates += (Join-Path $env:ProgramFiles "xmake\xmake.exe")
  }
  if ($env:LOCALAPPDATA) {
    $candidates += (Join-Path $env:LOCALAPPDATA "Programs\xmake\xmake.exe")
  }
  if ($env:USERPROFILE) {
    $candidates += (Join-Path $env:USERPROFILE "scoop\apps\xmake\current\xmake.exe")
    $candidates += (Join-Path $env:USERPROFILE "scoop\shims\xmake.exe")
  }
  if ($env:ProgramData) {
    $candidates += (Join-Path $env:ProgramData "chocolatey\bin\xmake.exe")
    $candidates += (Join-Path $env:ProgramData "chocolatey\lib\xmake\tools\xmake.exe")
  }

  foreach ($candidate in $candidates) {
    if ($candidate -and (Test-Path $candidate)) {
      return $candidate
    }
  }

  return $null
}

function Convert-ToCmdArgument {
  param([string]$Value)

  return "`"$($Value.Replace('"', '""'))`""
}

function Invoke-CmdBatchScriptWithOutput {
  param(
    [string[]]$ScriptLines,
    [string]$WorkingDirectory
  )

  $commandScriptPath = Join-Path $env:TEMP ("codex-cmd-" + [guid]::NewGuid().ToString("N") + ".cmd")
  $stdoutPath = Join-Path $env:TEMP ("codex-cmd-out-" + [guid]::NewGuid().ToString("N") + ".log")
  $stderrPath = Join-Path $env:TEMP ("codex-cmd-err-" + [guid]::NewGuid().ToString("N") + ".log")
  Set-Content -Path $commandScriptPath -Value $ScriptLines -Encoding ASCII

  try {
    Push-Location $WorkingDirectory
    try {
      $process = Start-Process `
        -FilePath "cmd.exe" `
        -ArgumentList @("/d", "/c", $commandScriptPath) `
        -WorkingDirectory $WorkingDirectory `
        -WindowStyle Hidden `
        -Wait `
        -PassThru `
        -RedirectStandardOutput $stdoutPath `
        -RedirectStandardError $stderrPath
    }
    finally {
      Pop-Location
    }

    $stdout = if (Test-Path $stdoutPath) {
      $content = Get-Content -Path $stdoutPath -Raw
      if ($null -eq $content) { "" } else { $content }
    } else {
      ""
    }
    $stderr = if (Test-Path $stderrPath) {
      $content = Get-Content -Path $stderrPath -Raw
      if ($null -eq $content) { "" } else { $content }
    } else {
      ""
    }
    $combinedOutput = "$stdout$stderr"
    $combinedOutput = [regex]::Replace(
      $combinedOutput,
      "(?ms)^'\\\\wsl(?:\.localhost|\$)\\.*?^UNC paths are not supported\.\s+Defaulting to Windows directory\.\r?\n?",
      ""
    )

    return @{
      Output = $combinedOutput
      ExitCode = $process.ExitCode
    }
  }
  finally {
    Remove-Item -LiteralPath $commandScriptPath -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $stdoutPath -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $stderrPath -Force -ErrorAction SilentlyContinue
  }
}

function Invoke-ProcessWithOutput {
  param(
    [string]$FilePath,
    [string[]]$ArgumentList,
    [string]$WorkingDirectory
  )

  $stdoutPath = Join-Path $env:TEMP ("codex-proc-out-" + [guid]::NewGuid().ToString("N") + ".log")
  $stderrPath = Join-Path $env:TEMP ("codex-proc-err-" + [guid]::NewGuid().ToString("N") + ".log")

  try {
    $process = Start-Process `
      -FilePath $FilePath `
      -ArgumentList $ArgumentList `
      -WorkingDirectory $WorkingDirectory `
      -WindowStyle Hidden `
      -Wait `
      -PassThru `
      -RedirectStandardOutput $stdoutPath `
      -RedirectStandardError $stderrPath

    $stdout = if (Test-Path $stdoutPath) {
      $content = Get-Content -Path $stdoutPath -Raw
      if ($null -eq $content) { "" } else { $content }
    } else {
      ""
    }
    $stderr = if (Test-Path $stderrPath) {
      $content = Get-Content -Path $stderrPath -Raw
      if ($null -eq $content) { "" } else { $content }
    } else {
      ""
    }

    $combinedOutput = "$stdout$stderr"
    $combinedOutput = [regex]::Replace(
      $combinedOutput,
      "(?ms)^'\\\\wsl(?:\.localhost|\$)\\.*?^UNC paths are not supported\.\s+Defaulting to Windows directory\.\r?\n?",
      ""
    )

    return @{
      Output = $combinedOutput
      ExitCode = $process.ExitCode
    }
  }
  finally {
    Remove-Item -LiteralPath $stdoutPath -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $stderrPath -Force -ErrorAction SilentlyContinue
  }
}

function Invoke-WslBashCommand {
  param(
    [string]$Distro,
    [string]$BashCommand
  )

  $wslCommand = Get-ResolvedCommand "wsl"
  if (-not $wslCommand) {
    throw "Required command not found: wsl"
  }

  $bootstrapLocation = if ($env:SystemRoot -and (Test-Path $env:SystemRoot)) {
    $env:SystemRoot
  } elseif ($env:SystemDrive) {
    "$($env:SystemDrive)\"
  } else {
    "C:\"
  }

  return Invoke-ProcessWithOutput `
    -FilePath $wslCommand `
    -ArgumentList @("-d", $Distro, "bash", "-lc", $BashCommand) `
    -WorkingDirectory $bootstrapLocation
}

function Invoke-GhCommand {
  param(
    [string[]]$Arguments,
    [hashtable]$WslContext,
    [switch]$AllowFailure
  )

  $formatFailureMessage = {
    param($Result)

    $message = "gh command failed with exit code $($Result.ExitCode): gh $($Arguments -join ' ')"
    if ($Result.Output -and -not [string]::IsNullOrWhiteSpace($Result.Output)) {
      return "$message`n$($Result.Output.TrimEnd())"
    }

    return $message
  }

  if ($WslContext) {
    $repoLinuxPath = Escape-BashSingleQuoted ($WslContext.LinuxPath.TrimEnd('/'))
    $argText = @($Arguments | ForEach-Object {
      "'" + (Escape-BashSingleQuoted $_) + "'"
    }) -join " "
    $bashCommand = "cd '$repoLinuxPath' && gh $argText"
    $result = Invoke-WslBashCommand -Distro $WslContext.Distro -BashCommand $bashCommand

    if (-not $AllowFailure -and $result.ExitCode -ne 0) {
      throw (& $formatFailureMessage $result)
    }
    return $result
  }

  $ghCommand = Get-ResolvedCommand "gh"
  if ($ghCommand) {
    $result = Invoke-ProcessWithOutput `
      -FilePath $ghCommand `
      -ArgumentList $Arguments `
      -WorkingDirectory ((Get-Location).Path)
    if (-not $AllowFailure -and $result.ExitCode -ne 0) {
      throw (& $formatFailureMessage $result)
    }
    return $result
  }

  if (-not $WslContext) {
    throw "Required command not found: gh"
  }
}

function Assert-ReleaseNote {
  param([string]$Path)
  if (-not (Test-Path $Path)) {
    throw "Release note missing: $Path"
  }
  $content = Get-Content $Path -Raw
  foreach ($required in @("## 변경 요약", "## 사용자 영향/호환성", "## 설치/업데이트 안내")) {
    if ($content -notmatch [regex]::Escape($required)) {
      throw "Release note section missing: $required"
    }
  }
}

function Parse-VersionFromXmake {
  param([string]$Path)

  $match = Select-String -Path $Path -Pattern 'set_version\("([^"]+)"\)' | Select-Object -First 1
  if (-not $match) {
    throw "Unable to parse version from $Path"
  }

  return $match.Matches[0].Groups[1].Value
}

function Get-ReleaseLocalArgumentsForPackaging {
  param(
    [switch]$SkipFrontendChecks,
    [switch]$SkipPluginBuild
  )

  $arguments = @("-NoPublish")
  if (-not $SkipFrontendChecks) {
    $arguments += "-SkipLint"
    $arguments += "-SkipFrontendBuild"
  }
  if (-not $SkipPluginBuild) {
    $arguments += "-SkipPluginBuild"
  }

  return $arguments
}

function Get-ShortGitSha {
  param([string]$RepoRoot = (Get-Location).Path)

  $result = Invoke-GitInRepo -RepoRoot $RepoRoot -Arguments @("rev-parse", "--short", "HEAD")
  if ($result.ExitCode -ne 0) {
    throw "git rev-parse failed for $RepoRoot : $($result.Output)"
  }

  return $result.Output.Trim()
}

function Resolve-PluginBuildPaths {
  param(
    [string]$RepoRoot = (Get-Location).Path,
    [string]$PluginDllPath = "build/windows/x64/release/TulliusWidgets.dll"
  )

  $resolvedRepoRoot = [System.IO.Path]::GetFullPath($RepoRoot)
  $resolvedPluginDllPath = if ([System.IO.Path]::IsPathRooted($PluginDllPath)) {
    [System.IO.Path]::GetFullPath($PluginDllPath)
  } else {
    Join-Path $resolvedRepoRoot $PluginDllPath
  }

  return @{
    RepoRoot = $resolvedRepoRoot
    PluginDllPath = $resolvedPluginDllPath
    StampPath = "$resolvedPluginDllPath.build.json"
  }
}

function Write-PluginBuildStamp {
  param(
    [string]$RepoRoot = (Get-Location).Path,
    [string]$PluginDllPath = "build/windows/x64/release/TulliusWidgets.dll"
  )

  $paths = Resolve-PluginBuildPaths -RepoRoot $RepoRoot -PluginDllPath $PluginDllPath
  $version = Parse-VersionFromXmake -Path (Join-Path $paths.RepoRoot "xmake.lua")
  $gitSha = Get-ShortGitSha -RepoRoot $paths.RepoRoot
  $stampDir = Split-Path -Parent $paths.StampPath
  if ($stampDir) {
    New-Item -ItemType Directory -Path $stampDir -Force | Out-Null
  }

  $stamp = [ordered]@{
    version = $version
    gitSha = $gitSha
  }
  $stamp | ConvertTo-Json -Compress | Set-Content -Path $paths.StampPath -Encoding UTF8
}

function Read-PluginBuildStamp {
  param(
    [string]$RepoRoot = (Get-Location).Path,
    [string]$PluginDllPath = "build/windows/x64/release/TulliusWidgets.dll"
  )

  $paths = Resolve-PluginBuildPaths -RepoRoot $RepoRoot -PluginDllPath $PluginDllPath
  if (-not (Test-Path $paths.StampPath)) {
    return $null
  }

  try {
    return Get-Content -Path $paths.StampPath -Raw | ConvertFrom-Json
  }
  catch {
    return $null
  }
}

function Test-HasNativeWorktreeChanges {
  param([string]$RepoRoot = (Get-Location).Path)

  $result = Invoke-GitInRepo -RepoRoot $RepoRoot -Arguments @(
    "status",
    "--short",
    "--untracked-files=all",
    "--",
    "src",
    "xmake.lua",
    "lib/commonlibsse-ng"
  )
  if ($result.ExitCode -ne 0) {
    throw "git status failed for $RepoRoot : $($result.Output)"
  }

  return -not [string]::IsNullOrWhiteSpace($result.Output.Trim())
}

function Test-CanReuseExistingPluginDll {
  param(
    [string]$RepoRoot = (Get-Location).Path,
    [string]$PluginDllPath = "build/windows/x64/release/TulliusWidgets.dll"
  )

  $paths = Resolve-PluginBuildPaths -RepoRoot $RepoRoot -PluginDllPath $PluginDllPath

  if (-not (Test-Path $paths.PluginDllPath)) {
    return $false
  }

  $stamp = Read-PluginBuildStamp -RepoRoot $paths.RepoRoot -PluginDllPath $paths.PluginDllPath
  if (-not $stamp) {
    return $false
  }

  $currentVersion = Parse-VersionFromXmake -Path (Join-Path $paths.RepoRoot "xmake.lua")
  $currentGitSha = Get-ShortGitSha -RepoRoot $paths.RepoRoot
  if ("$($stamp.version)" -ne $currentVersion -or "$($stamp.gitSha)" -ne $currentGitSha) {
    return $false
  }

  return -not (Test-HasNativeWorktreeChanges -RepoRoot $paths.RepoRoot)
}

function Invoke-CmdBatchScript {
  param(
    [string[]]$ScriptLines,
    [string]$WorkingDirectory
  )

  $result = Invoke-CmdBatchScriptWithOutput -ScriptLines $ScriptLines -WorkingDirectory $WorkingDirectory
  if ($result.Output) {
    Write-Host -NoNewline $result.Output
  }
  return $result.ExitCode
}

function ConvertTo-CmdCallCommand {
  param([string]$Command)

  # A .cmd/.bat (npm.cmd, VsDevCmd.bat, ...) invoked without "call" replaces the running batch,
  # so every later step is silently skipped and cmd exits 0. "call" is harmless for .exe targets.
  if ($Command -match '^\s*call\s') {
    return $Command.Trim()
  }
  return "call $($Command.Trim())"
}

function Get-CmdCommandsScriptLines {
  param(
    [string]$Path,
    [string[]]$Commands
  )

  # Markers are echoed by step index only, so command text never has to be escaped for echo.
  # Each errorlevel check sits on its own line so %errorlevel% expands after the step has run,
  # and "not ==0" also catches negative exit codes (npm reports e.g. -4058) that "if errorlevel 1" misses.
  $lines = [System.Collections.Generic.List[string]]::new()
  $lines.Add("@echo off")
  $lines.Add("setlocal")

  $steps = @(
    @{ Index = 0; Command = $(if ($Path.StartsWith("\\")) { "pushd `"$Path`" 2>&1" } else { "cd /d `"$Path`" 2>&1" }) }
  )
  for ($i = 0; $i -lt $Commands.Count; $i++) {
    $steps += @{ Index = $i + 1; Command = "$(ConvertTo-CmdCallCommand -Command $Commands[$i]) 2>&1" }
  }

  foreach ($step in $steps) {
    $index = $step.Index
    $lines.Add("echo ##TW-STEP-BEGIN $index")
    $lines.Add($step.Command)
    $lines.Add('set "TW_STEP_RC=%errorlevel%"')
    $lines.Add("if not `"%TW_STEP_RC%`"==`"0`" echo ##TW-STEP-FAIL $index %TW_STEP_RC%")
    $lines.Add('if not "%TW_STEP_RC%"=="0" exit /b %TW_STEP_RC%')
    $lines.Add("echo ##TW-STEP-DONE $index")
  }

  $lines.Add("endlocal")
  $lines.Add("exit /b 0")
  return ,$lines.ToArray()
}

function Resolve-CmdCommandsOutput {
  param(
    [string]$Output,
    [string]$Path,
    [string[]]$Commands,
    [int]$ExitCode
  )

  $total = $Commands.Count
  $describe = {
    param([int]$Index)
    if ($Index -eq 0) { return "enter $Path" }
    return ConvertTo-CmdCallCommand -Command $Commands[$Index - 1]
  }

  $lastDone = -1
  $failedStep = $null
  $failedCode = $null
  $display = [System.Text.StringBuilder]::new()

  # A step whose output does not end with a newline (a progress bar ending in a bare CR, say)
  # gets the next marker appended to its last line, so markers are matched at the end of a
  # line and whatever precedes them is kept as that step's output.
  foreach ($line in ("$Output" -split "\r?\n|\r")) {
    if ($line -match '^(.*?)##TW-STEP-(BEGIN|DONE|FAIL) (\d+)(?: (-?\d+))?\s*$') {
      $precedingText = $Matches[1]
      $kind = $Matches[2]
      $index = [int]$Matches[3]
      $markerCode = $Matches[4]
      if ($precedingText.Trim()) {
        [void]$display.AppendLine($precedingText)
      }
      $label = if ($index -eq 0) { "[cmd] (setup)" } else { "[cmd] ($index/$total)" }
      switch ($kind) {
        "BEGIN" { [void]$display.AppendLine("$label $(& $describe $index)") }
        "DONE" {
          $lastDone = $index
          if ($index -gt 0) { [void]$display.AppendLine("$label ok") }
        }
        "FAIL" {
          $failedStep = $index
          $failedCode = [int]$markerCode
          [void]$display.AppendLine("$label FAILED with exit code ${failedCode}: $(& $describe $index)")
        }
      }
      continue
    }
    [void]$display.AppendLine($line)
  }

  $errorMessage = $null
  if ($null -ne $failedStep) {
    $stepLabel = if ($failedStep -eq 0) { "Setup step" } else { "Step $failedStep/$total" }
    $errorMessage = "$stepLabel failed with exit code ${failedCode}: $(& $describe $failedStep)"
  } elseif ($ExitCode -ne 0) {
    $errorMessage = "Command batch failed with exit code $ExitCode after step $([Math]::Max($lastDone, 0))/$total completed."
  } elseif ($lastDone -ne $total) {
    $nextStep = $lastDone + 1
    $errorMessage = "Command batch ended without an error code, but step $nextStep/$total never completed: $(& $describe $nextStep)"
  }

  return @{
    Display = $display.ToString().TrimEnd()
    ErrorMessage = $errorMessage
  }
}

function Invoke-CheckedNativeCommand {
  param(
    [string]$Description,
    [scriptblock]$ScriptBlock
  )

  # PowerShell does not stop on a native command's non-zero exit code, even with
  # $ErrorActionPreference = "Stop", so each step checks $LASTEXITCODE explicitly.
  $global:LASTEXITCODE = 0
  & $ScriptBlock
  $exitCode = $global:LASTEXITCODE
  if ($exitCode -ne 0) {
    throw "$Description failed with exit code $exitCode"
  }
}

function Invoke-CmdCommands {
  param(
    [string]$Path,
    [string[]]$Commands
  )

  $filteredCommands = @($Commands | Where-Object { $_ })
  if ($filteredCommands.Count -eq 0) {
    return
  }

  $bootstrapLocation = if ($env:SystemRoot -and (Test-Path $env:SystemRoot)) {
    $env:SystemRoot
  } elseif ($env:SystemDrive) {
    "$($env:SystemDrive)\"
  } else {
    "C:\"
  }

  $scriptLines = Get-CmdCommandsScriptLines -Path $Path -Commands $filteredCommands
  Push-Location $bootstrapLocation
  try {
    $result = Invoke-CmdBatchScriptWithOutput -ScriptLines $scriptLines -WorkingDirectory $bootstrapLocation
  }
  finally {
    Pop-Location
  }

  $resolved = Resolve-CmdCommandsOutput `
    -Output $result.Output `
    -Path $Path `
    -Commands $filteredCommands `
    -ExitCode $result.ExitCode
  if ($resolved.Display) {
    Write-Host $resolved.Display
  }
  if ($resolved.ErrorMessage) {
    throw $resolved.ErrorMessage
  }
}

function Get-WslContext {
  param([string]$Path)

  if ($Path -notmatch '^\\\\wsl(?:\.localhost|\$)\\([^\\]+)\\(.*)$') {
    return $null
  }

  return @{
    Distro = $matches[1]
    LinuxPath = "/" + (($matches[2] -replace '\\', '/').TrimStart('/'))
  }
}

function Resolve-WslRepoPath {
  param(
    [hashtable]$WslContext,
    [string]$Path
  )

  if (-not $WslContext -or [string]::IsNullOrWhiteSpace($Path)) {
    return $Path
  }

  $normalizedPath = $Path -replace '\\', '/'
  if ($normalizedPath.StartsWith("/")) {
    return $normalizedPath
  }

  $normalizedPath = $normalizedPath -replace '^\.(/)+', ''

  return ($WslContext.LinuxPath.TrimEnd('/') + "/" + $normalizedPath)
}

function Invoke-GitInRepo {
  param(
    [string]$RepoRoot = (Get-Location).Path,
    [string[]]$Arguments
  )

  $resolvedRepoRoot = [System.IO.Path]::GetFullPath($RepoRoot)

  $gitCommand = Get-ResolvedCommand "git"
  if ($gitCommand) {
    $gitArguments = @("-c", "safe.directory=$resolvedRepoRoot", "-C", $resolvedRepoRoot) + $Arguments
    $commandLine = (Convert-ToCmdArgument $gitCommand) + " " + (($gitArguments | ForEach-Object { Convert-ToCmdArgument $_ }) -join " ")
    return Invoke-CmdBatchScriptWithOutput `
      -WorkingDirectory $resolvedRepoRoot `
      -ScriptLines @("@echo off", "setlocal", $commandLine, "exit /b %errorlevel%")
  }

  $wslContext = Get-WslContext -Path $resolvedRepoRoot
  if (-not $wslContext) {
    throw "Required command not found: git"
  }

  $repoLinuxPath = Escape-BashSingleQuoted ($wslContext.LinuxPath.TrimEnd('/'))
  $argText = @($Arguments | ForEach-Object {
    "'" + (Escape-BashSingleQuoted $_) + "'"
  }) -join " "
  $bashCommand = "cd '$repoLinuxPath' && git -c 'safe.directory=$repoLinuxPath' -C '$repoLinuxPath' $argText"
  return Invoke-WslBashCommand -Distro $wslContext.Distro -BashCommand $bashCommand
}

function Escape-BashSingleQuoted {
  param([string]$Value)

  return $Value.Replace("'", "'""'""'")
}

function New-StageRoot {
  param(
    [string]$Prefix
  )

  $stageRoot = Join-Path $env:TEMP ("$Prefix-" + [guid]::NewGuid().ToString("N"))
  New-Item -ItemType Directory -Path $stageRoot -Force | Out-Null
  return $stageRoot
}

function Copy-FileToStage {
  param(
    [string]$SourceRoot,
    [string]$StageRoot,
    [string]$RelativePath
  )

  $sourcePath = Join-Path $SourceRoot $RelativePath
  if (-not (Test-Path $sourcePath)) {
    throw "Required path missing from worktree: $RelativePath"
  }

  $destinationPath = Join-Path $StageRoot $RelativePath
  $destinationDir = Split-Path -Parent $destinationPath
  if ($destinationDir) {
    New-Item -ItemType Directory -Path $destinationDir -Force | Out-Null
  }

  Copy-Item -LiteralPath $sourcePath -Destination $destinationPath -Force
}

function Copy-DirectorySnapshot {
  param(
    [string]$SourcePath,
    [string]$DestinationPath
  )

  if (-not (Test-Path $SourcePath)) {
    throw "Directory source missing: $SourcePath"
  }

  New-Item -ItemType Directory -Path $DestinationPath -Force | Out-Null
  $bootstrapLocation = if ($env:SystemRoot -and (Test-Path $env:SystemRoot)) {
    $env:SystemRoot
  } elseif ($env:SystemDrive) {
    "$($env:SystemDrive)\"
  } else {
    "C:\"
  }

  $robocopyPath = if ($env:SystemRoot) {
    Join-Path $env:SystemRoot "System32\robocopy.exe"
  } else {
    "robocopy.exe"
  }

  $robocopyCommand = "`"$robocopyPath`" `"$SourcePath`" `"$DestinationPath`" /MIR /SL /XD .git .xmake build dist node_modules /XF .git /NJH /NJS /NDL /NFL /NP"
  $exitCode = Invoke-CmdBatchScript `
    -WorkingDirectory $bootstrapLocation `
    -ScriptLines @(
      "@echo off",
      "setlocal",
      $robocopyCommand,
      "exit /b %errorlevel%"
    )

  if ($exitCode -gt 7) {
    throw "robocopy failed with exit code ${exitCode}: $SourcePath -> $DestinationPath"
  }
}

function Copy-CommonLibSseNgReleaseSubset {
  param(
    [string]$SourceRoot,
    [string]$StageRoot
  )

  $commonLibRoot = Join-Path $SourceRoot "lib\commonlibsse-ng"
  Copy-FileToStage -SourceRoot $SourceRoot -StageRoot $StageRoot -RelativePath "lib\commonlibsse-ng\xmake.lua"
  # Older CommonLib releases kept the plugin rules in xmake-rules.lua; newer ones inline
  # them in xmake.lua and load their templates from res\.
  if (Test-Path (Join-Path $commonLibRoot "xmake-rules.lua")) {
    Copy-FileToStage -SourceRoot $SourceRoot -StageRoot $StageRoot -RelativePath "lib\commonlibsse-ng\xmake-rules.lua"
  }

  foreach ($relativeDirectory in @(
    "lib\commonlibsse-ng\include",
    "lib\commonlibsse-ng\src",
    "lib\commonlibsse-ng\res"
  )) {
    $sourceDirectory = Join-Path $SourceRoot $relativeDirectory
    if ($relativeDirectory.EndsWith("\res") -and -not (Test-Path $sourceDirectory)) {
      continue
    }
    Copy-DirectorySnapshot `
      -SourcePath $sourceDirectory `
      -DestinationPath (Join-Path $StageRoot $relativeDirectory)
  }

  if (-not (Test-Path (Join-Path $commonLibRoot "xmake.lua"))) {
    throw "Required path missing from worktree: lib\\commonlibsse-ng\\xmake.lua"
  }
}

function Prepare-PluginBuildWorkspace {
  param(
    [string]$SourceRoot,
    [hashtable]$WslContext
  )

  $stageRoot = New-StageRoot -Prefix "TulliusWidgets-plugin-build"
  if (Test-Path (Join-Path $SourceRoot ".gitmodules")) {
    Copy-FileToStage -SourceRoot $SourceRoot -StageRoot $stageRoot -RelativePath ".gitmodules"
  }
  Copy-FileToStage -SourceRoot $SourceRoot -StageRoot $stageRoot -RelativePath "xmake.lua"
  if (Test-Path (Join-Path $SourceRoot "xmake-requires.lock")) {
    Copy-FileToStage -SourceRoot $SourceRoot -StageRoot $stageRoot -RelativePath "xmake-requires.lock"
  }
  Copy-DirectorySnapshot `
    -SourcePath (Join-Path $SourceRoot "src") `
    -DestinationPath (Join-Path $stageRoot "src")
  Copy-CommonLibSseNgReleaseSubset -SourceRoot $SourceRoot -StageRoot $stageRoot

  return $stageRoot
}

function Sync-RequiresLockFromStage {
  param(
    [string]$StageRoot,
    [string]$RepoRoot
  )

  $stagedLockPath = Join-Path $StageRoot "xmake-requires.lock"
  if (-not (Test-Path $stagedLockPath)) {
    return $false
  }

  $repoLockPath = Join-Path $RepoRoot "xmake-requires.lock"
  if (Test-Path $repoLockPath) {
    $stagedText = Get-Content -LiteralPath $stagedLockPath -Raw
    $repoText = Get-Content -LiteralPath $repoLockPath -Raw
    if ($stagedText -eq $repoText) {
      return $false
    }
  }

  Copy-Item -LiteralPath $stagedLockPath -Destination $repoLockPath -Force
  Write-Host "xmake-requires.lock was updated by the staged build. Review and commit it."
  return $true
}

function Prepare-FrontendBuildWorkspace {
  param(
    [string]$SourceRoot,
    [hashtable]$WslContext
  )

  $stageRoot = New-StageRoot -Prefix "TulliusWidgets-frontend-build"
  try {
    Copy-DirectorySnapshot `
      -SourcePath (Join-Path $SourceRoot "view") `
      -DestinationPath (Join-Path $stageRoot "view")
    # The view's settings protocol tests import the decision vectors shared with the native
    # tests, and `npm run build` type-checks them.
    Copy-FileToStage `
      -SourceRoot $SourceRoot `
      -StageRoot $stageRoot `
      -RelativePath "scripts/native-tests/settings-sync-vectors.json"
  } catch {
    Remove-Item -LiteralPath $stageRoot -Recurse -Force -ErrorAction SilentlyContinue
    throw
  }

  return $stageRoot
}

function Publish-StagedFrontendDist {
  param(
    [string]$StagedViewDist,
    [string]$RepoViewDist
  )

  # The repo's existing view stays in place until a complete replacement sits next to it,
  # so a failed build or an interrupted copy over \\wsl.localhost never leaves it missing.
  if (-not $StagedViewDist -or -not (Test-Path -LiteralPath (Join-Path $StagedViewDist "index.html"))) {
    throw "Staged frontend build output is missing index.html: $StagedViewDist (left $RepoViewDist untouched)"
  }

  $leaf = Split-Path -Leaf $RepoViewDist
  New-Item -ItemType Directory -Path (Split-Path -Parent $RepoViewDist) -Force | Out-Null
  # .NET resolves relative paths against the process directory, not the PowerShell location.
  $parent = (Resolve-Path -LiteralPath (Split-Path -Parent $RepoViewDist)).ProviderPath
  $RepoViewDist = Join-Path $parent $leaf

  $suffix = [guid]::NewGuid().ToString("N").Substring(0, 12)
  $incoming = Join-Path $parent ".$leaf.incoming-$suffix"
  $previous = Join-Path $parent ".$leaf.previous-$suffix"

  try {
    Copy-Item -LiteralPath $StagedViewDist -Destination $incoming -Recurse -Force -ErrorAction Stop
    if (-not (Test-Path -LiteralPath (Join-Path $incoming "index.html"))) {
      throw "Copied frontend output is missing index.html: $incoming"
    }
  }
  catch {
    if (Test-Path -LiteralPath $incoming) {
      Remove-Item -LiteralPath $incoming -Recurse -Force -ErrorAction SilentlyContinue
    }
    throw
  }

  # Directory.Move only renames (the paths are siblings), unlike Move-Item, which falls back to
  # copy-then-delete when a rename is refused and can leave a duplicate or half-deleted view.
  $hadPrevious = Test-Path -LiteralPath $RepoViewDist
  try {
    if ($hadPrevious) {
      [System.IO.Directory]::Move($RepoViewDist, $previous)
    }
    [System.IO.Directory]::Move($incoming, $RepoViewDist)
  }
  catch {
    $swapError = $_
    if ($hadPrevious -and -not (Test-Path -LiteralPath $RepoViewDist) -and (Test-Path -LiteralPath $previous)) {
      try {
        [System.IO.Directory]::Move($previous, $RepoViewDist)
      }
      catch {
        Write-Warning "Could not move the previous frontend dist back from ${previous} to ${RepoViewDist}: $($_.Exception.Message)"
      }
    }
    if (Test-Path -LiteralPath $incoming) {
      Remove-Item -LiteralPath $incoming -Recurse -Force -ErrorAction SilentlyContinue
    }
    throw $swapError
  }

  if ($hadPrevious) {
    try {
      Remove-Item -LiteralPath $previous -Recurse -Force -ErrorAction Stop
    }
    catch {
      Write-Warning "Updated $RepoViewDist, but could not remove the previous copy at ${previous}: $($_.Exception.Message)"
    }
  }
}

function Initialize-ReleasePackageStage {
  param(
    [string]$FrontendSourcePath,
    [string]$PluginDllPath,
    [string]$StageRoot
  )

  if (-not (Test-Path $FrontendSourcePath)) {
    throw "Frontend source missing: $FrontendSourcePath"
  }
  if (-not (Test-Path $PluginDllPath)) {
    throw "Plugin DLL missing: $PluginDllPath"
  }

  $stageViewParent = Join-Path $StageRoot "PrismaUI/views"
  $stagePluginDir = Join-Path $StageRoot "SKSE/Plugins"
  New-Item -ItemType Directory -Path $stageViewParent -Force | Out-Null
  New-Item -ItemType Directory -Path $stagePluginDir -Force | Out-Null

  Copy-Item -LiteralPath $FrontendSourcePath -Destination (Join-Path $stageViewParent "TulliusWidgets") -Recurse -Force
  Copy-Item -LiteralPath $PluginDllPath -Destination (Join-Path $stagePluginDir "TulliusWidgets.dll") -Force
}

# Windows PowerShell 5.1 ships Microsoft.PowerShell.Archive 1.0.1, whose Compress-Archive writes '\'
# into zip entry names (the v1.10.0 zip was packed that way). The zip format wants '/', and tools
# outside Windows read such entries as file names with backslashes in them. PowerShell 7 packs '/'.
function Assert-ReleasePowerShell {
  param([version]$Version = $PSVersionTable.PSVersion)

  if ($Version.Major -lt 7) {
    throw "release-local.ps1 needs PowerShell 7 (pwsh); this is PowerShell $Version, whose Compress-Archive writes '\' into zip entry names. Run it with pwsh: see docs/local-release.ko.md."
  }
}

function Assert-ZipEntryPathsUseForwardSlashes {
  param([Parameter(Mandatory = $true)][string]$Path)

  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $resolved = (Resolve-Path -LiteralPath $Path).ProviderPath
  $archive = [System.IO.Compression.ZipFile]::OpenRead($resolved)
  try {
    $backslashed = @($archive.Entries | Where-Object { $_.FullName.Contains('\') } | ForEach-Object { $_.FullName })
  } finally {
    $archive.Dispose()
  }

  if ($backslashed.Count -gt 0) {
    $examples = ($backslashed | Select-Object -First 3) -join ', '
    throw "$Path has $($backslashed.Count) entries with '\' in their names (for example $examples). Pack it with PowerShell 7."
  }
}

function Assert-TulliusWidgetsBuildOutputs {
  param(
    [string]$FrontendOutputPath = "dist/PrismaUI/views/TulliusWidgets",
    [string]$PluginDllPath = "build/windows/x64/release/TulliusWidgets.dll"
  )

  if (-not (Test-Path (Join-Path $FrontendOutputPath "index.html"))) {
    throw "Frontend output missing: $FrontendOutputPath/index.html"
  }
  if (-not (Test-Path $PluginDllPath)) {
    throw "Plugin DLL missing: $PluginDllPath"
  }
}

function Remove-StageRoots {
  param(
    [string[]]$Paths
  )

  foreach ($path in @($Paths | Where-Object { $_ })) {
    if (Test-Path $path) {
      Remove-Item -LiteralPath $path -Recurse -Force
    }
  }
}
