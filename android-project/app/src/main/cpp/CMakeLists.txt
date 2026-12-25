cmake_minimum_required(VERSION 3.22.1)
project(infin8_pty C)

add_library(infin8_pty SHARED termux_pty.c)

find_library(log-lib log)

target_link_libraries(infin8_pty
    ${log-lib}
)

# Align PT_LOAD segments to 16 KB (0x4000) for Android 15-17 ARM64 devices.
target_link_options(infin8_pty PRIVATE
    "-Wl,-z,max-page-size=16384"
    "-Wl,-z,common-page-size=16384"
)
