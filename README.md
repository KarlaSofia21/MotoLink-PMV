# MotoLink · Panel de la base (PMV concierge)

**Versión:** v1.0 · 2026-11-28
**Bina 11 · Grupo 10° B · Integradora, UTHH**
**URL publicada:** https://USUARIO.github.io/motolink-pmv/ (sustituir por la real)

## Qué prueba

H1: los clientes que piden a un comercio que solo acepta efectivo pagan el pedido por adelantado a la base en al menos 40 % de los pedidos elegibles cuando se les ofrece.
H2 (condición): la base verifica cada pago con una mediana de 3 minutos o menos y entrega el fondo de compras al repartidor.

## Qué hace el software y qué se hace a mano

| Paso | Software (este panel) | Manual (base o bina) |
|---|---|---|
| Registrar pedido | Asigna código B-001…, decide elegibilidad, guarda fecha, monto en rango y relación con el cliente | La base captura el pedido que llegó por WhatsApp |
| Ofrecer pago | Genera la plantilla con monto, cuenta y regla de devolución | La base la pega y envía por WhatsApp |
| Verificar | Calcula los minutos entre comprobante y confirmación; no permite marcar “pagado” sin verificación | La base revisa su banca |
| Avisar al repartidor | Genera el aviso “PAGADO” solo si el pago se verificó | La base lo envía y entrega el fondo de compras en efectivo |
| Medir | TPA, cobertura de oferta, mediana de verificación, guardrails y desgloses | La bina exporta el CSV cada día |

La bina nunca recibe ni maneja dinero.

## Ruta de demostración (para el docente)

1. Abrir la URL publicada.
2. Ir a **Ajustes y datos** → **Cargar datos de demostración**. Aparece la franja roja “DATOS FICTICIOS”.
3. **Pedidos y pago** → quitar “Mostrar solo pedidos abiertos” para ver 7 pedidos ficticios (pago verificado, comprobante sin depósito, efectivo, no ofrecido, no elegible y uno abierto).
4. En el pedido abierto D-007: *Ya se envió la oferta* → *Mandó comprobante* → *El dinero sí está en la cuenta* → marcar el fondo → *Cerrar pedido*.
5. **Métricas**: revisar TPA, cobertura, mediana y la regla de decisión.
6. **Ajustes y datos** → *Salir de la demostración* para volver a la bitácora real (vacía en un navegador nuevo).

## Tratamiento de errores básicos

- No registra un pedido si faltan respuestas o si el monto conocido está vacío.
- Rechaza textos que parezcan teléfonos o números de cuenta (7 o más dígitos seguidos).
- No permite una hora de verificación anterior al comprobante.
- No se puede cerrar un pedido elegible sin resolver la oferta y el pago.
- Advierte si un pedido pagado se cierra sin fondo entregado (guardrail).
- Si el navegador no puede guardar, avisa que se exporte el CSV.

## Persistencia y límites

- Los datos se guardan en `localStorage` del navegador donde se capturan. No hay servidor, cuentas ni sincronización.
- Si se borra el historial del navegador, se pierden los registros no exportados: la base exporta el CSV al cerrar cada día y la bina lo guarda en su carpeta privada.
- Los datos de demostración se guardan aparte y nunca se mezclan con la bitácora real.
- No procesa pagos ni se conecta a bancos.

## Ejecutar localmente

No necesita instalación. Abrir `index.html` en un navegador, o servir la carpeta:

```
python -m http.server 8000
```

y abrir http://localhost:8000

## Publicar en GitHub Pages

1. Crear un repositorio público `motolink-pmv` en GitHub.
2. Subir `index.html`, `styles.css`, `app.js` y `README.md`.
3. Settings → Pages → Source: *Deploy from a branch* → rama `main`, carpeta `/ (root)` → Save.
4. Esperar 1–2 minutos y abrir `https://USUARIO.github.io/motolink-pmv/`.
5. Probar el enlace desde una ventana de incógnito.

## Archivos

| Archivo | Contenido |
|---|---|
| index.html | Estructura del panel |
| styles.css | Estilos |
| app.js | Lógica, validaciones, métricas, CSV y datos de demostración |

Sin dependencias, secretos ni configuración.
