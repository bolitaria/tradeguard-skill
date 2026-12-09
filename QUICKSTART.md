# Quickstart (5 minutos)

## 1. Consigue tu API key

Alta en el servicio → recibes una clave `tg_live_...` que se muestra **una sola vez**.

## 2. Configura el entorno

```bash
export TRADEGUARD_URL=https://api.tradeguard.example
export TRADEGUARD_API_KEY=tg_live_tu_clave
```

## 3. Prueba el motor

```bash
python3 examples/check_trade.py
```

Debe imprimir `ALLOW` o `DENY` con `decisionId` y cuota restante.

## 4. Conecta tu agente por MCP

Copia `examples/mcp-config.json` en la configuración de tu cliente MCP y ajusta
la ruta al `server.mjs`. Herramientas disponibles:

- `tradeguard_check_trade`
- `tradeguard_get_decision`
- `tradeguard_usage`

## 5. Ajusta tu política

Tu tenant arranca en modo `SHADOW` con la política `trading-desk` activa: verás
`wouldDeny` sin bloquear nada.

Para bloquear de verdad, pasa al plan Starter y cambia el modo a `ENFORCE`. Los
packs de pago (pagos y compras) se instalan desde la consola, no vienen en este repo.

## Siguiente paso

- Revisa la evidencia en el panel o con `GET /v1/audit/export.csv`.
- Ajusta tus límites en la política, no en el prompt del agente.
- Si algo no encaja, escribe a soporte con el `decisionId`: no hace falta más.
