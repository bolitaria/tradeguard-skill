## What changed

<!-- One paragraph. Link the issue if there is one. -->

## Why

<!-- The agent use case or the failure this fixes. -->

## Checklist

- [ ] I ran `python -m compileall -q sdk examples`
- [ ] I ran `PYTHONPATH=sdk/python python -m unittest discover -s tests`
- [ ] I ran `node --check mcp-server/server.mjs`
- [ ] No API keys, tokens or customer data in the diff
- [ ] Docs updated if the public behaviour changed
