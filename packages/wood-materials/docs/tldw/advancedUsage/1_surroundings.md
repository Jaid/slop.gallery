# surroundings

- `environment` is what the wood reflects instead of the scene’s environment. The material borrows it and never disposes it. `environmentIntensity` is how strongly, 1 by default. The strength of the scene’s environment is the scene’s own `environmentIntensity`.
- `glow` is light it gets from its surroundings beyond the scene’s lights, as linear RGB factors, which it scatters back in its own color.
