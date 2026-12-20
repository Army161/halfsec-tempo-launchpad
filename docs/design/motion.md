# Motion

- **Signature:** the split hand jumps every 500 ms; the steel hand sweeps smoothly. Nothing else on screen moves
  continuously.
- **Easing:** `cubic-bezier(0.22, 0.61, 0.36, 1)` for reveals, 320 ms for UI, 900 ms for section reveals.
- **Trades:** a row flashes its up/down color once (900 ms); a confirmed trade draws its receipt with a 320 ms rise.
- **Ticker:** live trades scroll slowly with a pause button.
- **Compositor only:** animate transform and opacity.
- **Reduced motion:** hands stop at a fixed split, flashes and the ticker are off.
