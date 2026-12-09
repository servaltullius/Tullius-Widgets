#pragma once

#include "SettingsSyncRules.h"

#include <algorithm>
#include <array>
#include <chrono>
#include <filesystem>
#include <fstream>
#include <thread>

namespace TulliusWidgets::SettingsSync {

inline Observation ObserveOnce(const std::filesystem::path& path, std::uintmax_t limit)
{
    std::error_code error;
    const bool exists = std::filesystem::exists(path, error);
    if (error) return std::nullopt;
    if (!exists) return Missing{};
    const auto size = std::filesystem::file_size(path, error);
    if (error) return std::nullopt;
    if (size == 0) return NotSendable{0, 0};

    std::ifstream file(path, std::ios::binary);
    if (!file) return std::nullopt;
    if (size <= limit) {
        std::string raw(static_cast<std::size_t>(size), '\0');
        if (!file.read(raw.data(), static_cast<std::streamsize>(size))) return std::nullopt;
        if (file.peek() != std::char_traits<char>::eof() || file.bad()) return std::nullopt;
        return Bytes{std::move(raw)};
    }

    std::uint64_t hash = 14695981039346656037ull;
    std::array<char, 8192> buffer;
    auto remaining = size;
    while (remaining != 0) {
        const auto count = static_cast<std::streamsize>(
            std::min<std::uintmax_t>(remaining, buffer.size()));
        if (!file.read(buffer.data(), count)) return std::nullopt;
        for (std::streamsize i = 0; i < count; ++i) {
            hash ^= static_cast<unsigned char>(buffer[static_cast<std::size_t>(i)]);
            hash *= 1099511628211ull;
        }
        remaining -= static_cast<std::uintmax_t>(count);
    }
    if (file.peek() != std::char_traits<char>::eof() || file.bad()) return std::nullopt;
    return NotSendable{size, hash};
}

inline Observation Observe(const std::filesystem::path& path, std::uintmax_t limit)
{
    auto result = ObserveOnce(path, limit);
    for (const auto delay : {50, 200}) {
        if (result) break;
        std::this_thread::sleep_for(std::chrono::milliseconds(delay));
        result = ObserveOnce(path, limit);
    }
    return result;
}

}  // namespace TulliusWidgets::SettingsSync
