cmake_minimum_required(VERSION 3.16)
project(TinyRenderer LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

if(NOT CMAKE_BUILD_TYPE)
    set(CMAKE_BUILD_TYPE Release CACHE STRING "Build type" FORCE)
endif()

option(BUILD_SDL2_VIEWER "Build optional SDL2 interactive viewer" OFF)

add_library(tinyrenderer_core STATIC
    core/image.cpp
    core/mesh.cpp
    core/renderer.cpp
    core/synthetic.cpp
)

target_include_directories(tinyrenderer_core PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}
    ${CMAKE_CURRENT_SOURCE_DIR}/third_party
)

if(CMAKE_CXX_COMPILER_ID MATCHES "Clang|GNU")
    target_compile_options(tinyrenderer_core PRIVATE
        -Wall -Wextra -Wpedantic
        $<$<CONFIG:Release>:-O3>
    )
endif()

add_executable(tinyrenderer_cli
    cli/main.cpp
)

target_link_libraries(tinyrenderer_cli PRIVATE tinyrenderer_core)

if(CMAKE_CXX_COMPILER_ID MATCHES "Clang|GNU")
    target_compile_options(tinyrenderer_cli PRIVATE
        -Wall -Wextra -Wpedantic
        $<$<CONFIG:Release>:-O3>
    )
endif()

if(BUILD_SDL2_VIEWER)
    find_package(SDL2 REQUIRED)
    add_executable(tinyrenderer_viewer
        viewer/main.cpp
    )
    if(TARGET SDL2::SDL2)
        target_link_libraries(tinyrenderer_viewer PRIVATE tinyrenderer_core SDL2::SDL2)
    else()
        target_include_directories(tinyrenderer_viewer PRIVATE ${SDL2_INCLUDE_DIRS})
        target_link_libraries(tinyrenderer_viewer PRIVATE tinyrenderer_core ${SDL2_LIBRARIES})
    endif()
    if(CMAKE_CXX_COMPILER_ID MATCHES "Clang|GNU")
        target_compile_options(tinyrenderer_viewer PRIVATE
            -Wall -Wextra -Wpedantic
            $<$<CONFIG:Release>:-O3>
        )
    endif()
endif()
