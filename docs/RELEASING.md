# Releasing

One tag publishes everything. The workflow does the rest.

## Versioning

Semantic versioning across three artifacts: the skill bundle, `tradeguard-mcp`
and the `tradeguard` Python package.

| Change | Version |
|---|---|
| Contract break (fields, status codes, tool names) | major |
| New tool, new SDK method, new policy | minor |
| Docs, fixes, typo | patch |

`VERSION`, `mcp-server/package.json` and `sdk/python/pyproject.toml` must agree.

## Checklist

1. Update `VERSION`, `package.json` and `pyproject.toml`.
2. Update `CHANGELOG.md`.
3. Run the checks from the README.
4. Commit and push to `main`.
5. Tag and push:

```bash
git tag -a v1.0.1 -m "v1.0.1"
git push origin v1.0.1
```

The `Release` workflow builds the ZIP, `SHA256SUMS`, the npm tarball and the
Python distribution, then creates the GitHub release. If `NPM_TOKEN` and
`PYPI_TOKEN` are configured, it also publishes both packages.

## Hotfix

Branch from the tag, fix, tag a patch version, push. Never move a published tag.

## Secrets

| Secret | Used by |
|---|---|
| `NPM_TOKEN` | `publish-npm` job |
| `PYPI_TOKEN` | `publish-pypi` job |

Without them, the release is created and the publish jobs are skipped.
