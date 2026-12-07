#pragma once

#include "SettingsSyncRules.h"

#include <filesystem>
#include <functional>

namespace TulliusWidgets::NativeStorage {

inline constexpr std::uintmax_t kMaxSettingsFileBytes = 256 * 1024;
using SettingsPublish = std::function<void(std::string)>;
using SaveCompletion = std::function<void(SettingsSync::Result, std::optional<std::string>)>;

std::filesystem::path GetSettingsDirectoryPath(const std::filesystem::path& gameRootPath);
std::filesystem::path GetSettingsPath(const std::filesystem::path& gameRootPath);
std::filesystem::path GetPresetPath(const std::filesystem::path& gameRootPath);

bool SaveSettingsAsync(
    const std::filesystem::path& gameRootPath, std::string payload, std::uint64_t baseGen,
    std::uint64_t revision, SettingsPublish publish, SaveCompletion onComplete);
void ReadSettingsAsync(
    const std::filesystem::path& gameRootPath, SettingsSync::ReadRequest request,
    SettingsPublish publish);
std::string LoadSettings(const std::filesystem::path& gameRootPath);

bool ExportPreset(const std::filesystem::path& gameRootPath, std::string_view jsonData);
bool LoadPreset(const std::filesystem::path& gameRootPath, std::string& outJson);

}  // namespace TulliusWidgets::NativeStorage
