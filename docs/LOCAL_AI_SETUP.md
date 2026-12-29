# SJ Maintenance — Local Automotive AI Setup (Windows)

## What this installs

The desktop app can connect to an Ollama service on the same computer at `127.0.0.1:11434`. The app uses the Ollama chat API with the active vehicle profile, recent service summaries, retrieved SJ guidance and locally available generic DTC records.

The optional `sj-auto-expert` model is created from the local `qwen3.5:4b` model using the repository Modelfile. This specializes the model's instructions and response discipline; it is **not a fine-tune**, does not add OEM training data and does not make the model authoritative.

## One-time setup

Open Windows PowerShell. Confirm Ollama is installed and running:

```powershell
ollama --version
ollama list
Invoke-RestMethod -Uri "http://127.0.0.1:11434/api/tags" -Method Get
```

If `qwen3.5:4b` is not listed, install it (this downloads model weights):

```powershell
ollama pull qwen3.5:4b
```

From the root of the cloned SJ Maintenance repository, run the setup script:

```powershell
.\scripts\install-sj-local-ai.ps1
```

The script verifies Ollama, starts its local server if needed, confirms the base model and creates the profile. It does not download model weights unless you explicitly add `-PullBaseModel`:

```powershell
.\scripts\install-sj-local-ai.ps1 -PullBaseModel
```

Manual alternative:

```powershell
ollama create sj-auto-expert -f ".\models\SJ-Auto-Expert.Modelfile"
ollama list
```

The expected model name is usually `sj-auto-expert:latest`. The app discovers the exact installed model name from Ollama; it does not assume the profile exists.

## Connect in SJ Maintenance

1. Start the SJ Maintenance desktop app.
2. Open **دستیار هوشمند خودرو → تنظیمات هوش مصنوعی**.
3. Enable **هوش مصنوعی محلی SJ (Ollama)**.
4. Select `sj-auto-expert:latest` (or another installed local model).
5. Select the correct vehicle profile and save.
6. Use **بررسی اتصال و دریافت مدل‌ها** again after installing or changing models.

The desktop app uses a restricted Electron IPC bridge. The renderer cannot select an arbitrary host: the main process contacts only `http://127.0.0.1:11434`, checks that the model is installed, limits the request size and accepts only bounded chat messages. Ollama models explicitly marked `:cloud` or with a remote host are filtered from the local model list. The local mode has no automatic cloud fallback.

For an additional Ollama-wide safeguard, you can optionally disable Ollama cloud features for your Windows user. This changes Ollama globally, not only SJ Maintenance:

```powershell
[Environment]::SetEnvironmentVariable("OLLAMA_NO_CLOUD", "1", "User")
```

Then quit Ollama from the system tray and start it again. To restore the default behavior, remove the user variable by setting its value to `$null` with `[Environment]::SetEnvironmentVariable("OLLAMA_NO_CLOUD", $null, "User")` and restart Ollama.

## Troubleshooting

If model discovery fails:

```powershell
Get-NetTCPConnection -LocalPort 11434 -State Listen -ErrorAction SilentlyContinue
ollama list
Invoke-RestMethod -Uri "http://127.0.0.1:11434/api/tags" -Method Get
```

If Ollama is installed but its server is not running, open Ollama from the Windows Start menu. If needed, start `ollama serve` in a PowerShell window; do not start a second server if the Ollama tray app already owns the port.

The PWA/browser fallback calls the same loopback API directly and may require adding the actual PWA origin to Ollama's `OLLAMA_ORIGINS` setting. The desktop IPC route does not depend on browser CORS. Android and iOS do not yet bundle an on-device model runtime.

## Privacy and limitations

- Local mode sends the question, selected non-identifying vehicle fields, up to eight recent service summaries, retrieved knowledge snippets and recent chat turns to the Ollama process on the same computer.
- VIN, plate, customer identity, address and free-text service notes are excluded by the current request allowlist.
- The model weights are installed and managed by the user through Ollama. SJ Maintenance does not silently download or bundle model weights.
- The local model can still make mistakes. Numeric specifications and repair procedures require exact, source-verified vehicle applicability.
- The included SJ symptom library is general guidance, not OEM-verified. OBDex is generic OBD-II DTC/PID data. This does not create universal ABS, SRS or TCM diagnosis.
- This build does not train a model, provide complete global repair documentation or authorize ECU write/programming operations.

## Official Ollama references

- [Ollama local API and application quickstart](https://docs.ollama.com/quickstart)
- [Ollama FAQ: local data handling, loopback binding, CORS and context length](https://docs.ollama.com/faq)
- [Ollama CLI: pull, create, list and serve](https://docs.ollama.com/cli)
