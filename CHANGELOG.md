# Changelog

All notable changes to `kubi-sdk` are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.0.1] - 2026-12-18

The library itself is unchanged from 1.0.0. This release updates the sample page in the repository.

### Changed

- `examples/`: each sample on the page is now an editor. Change the code and press 実行 (run), or Ctrl/Cmd+Enter, to execute it against the connected device; 元に戻す (reset) restores the original. Edits are not saved
- `examples/`: the page carries a Content Security Policy, and the local server (`pnpm demo`) sends `X-Content-Type-Options`, `frame-ancestors 'none'` and `Referrer-Policy`

## [1.0.0] - 2026-11-17

First release.

### Changed

- License: MIT (the pre-release draft used BSD 3-Clause)

### Added

- `Kubi` class for Web Bluetooth: `connect` / `disconnect` / `dispose`, connection state and Bluetooth availability
- Servo basic API, one device operation per call: `writePanGoal` / `writeTiltGoal`, `writePanSpeed` / `writeTiltSpeed`, `readPan` / `readTilt`. A read returns the measured position with its time (`Observed`). The speed setting is read back with `kubi.speed` (last written value; the device is not read). The library sends nothing to the device unless one of its methods is called
- Device status: battery voltage and status, servo errors, device button, Device Information
- Diagnostics: `onDiagnostic` for raw bytes and clamping events
- Byte-level protocol test vectors in `spec/vectors/protocol.json`
- Sample code in `examples/`, one file per method, with a page that runs them
- Demo in `demo/`, showing what is written (input) and what is read back (output)
