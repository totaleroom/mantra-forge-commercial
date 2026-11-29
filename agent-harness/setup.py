from setuptools import setup, find_namespace_packages

setup(
    name="cli-anything-mantra-forge",
    version="1.0.0",
    description="CLI-Anything harness and Model Context Protocol (MCP) server for Mantra Forge",
    author="TotaleRoom",
    packages=find_namespace_packages(include=["cli_anything.*"]),
    python_requires=">=3.9",
    install_requires=[
        "click>=8.0.0",
        "requests>=2.28.0",
    ],
    entry_points={
        "console_scripts": [
            "cli-anything-mantra-forge=cli_anything.mantra_forge.mantra_forge_cli:cli",
            "mantra-forge=cli_anything.mantra_forge.mantra_forge_cli:cli",
        ],
    },
)
