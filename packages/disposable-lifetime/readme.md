# disposable-lifetime

Effect-replay-safe React ownership of disposable resources, without any renderer dependency.

```tsx
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

const texture = useDisposable(useMemo(() => createTexture(), []))
```

The hook returns the same resource and owns its final disposal, including dependency replacement. Native `Disposable` resources are released through `[Symbol.dispose]()`; Three-style resources with a synchronous `.dispose()` method are adapted automatically.

Disposal is queued for the next microtask: a synchronous cleanup–setup sequence (such as React StrictMode effect replay) keeps the resource alive. It is terminal: the microtask grace period is not a cache or a timeout-based eviction policy.

Pass `undefined` when there is nothing to own. Replacing a resource with `undefined` still releases it.

## Limits

- Give each memoized resource one owning hook. Owners do not know of each other, so the first one to unmount disposes the resource for all of them. Do not also dispose it from another effect or renderer auto-disposal.
- Do not hide an owner with `<Activity>`. Hiding cleans up effects like an unmount, which disposes the resource, but keeps the memoized value, so the component comes back with a disposed resource.
- This is for resources that already exist during render. Asynchronously prepared resources should instead be created and owned inside their effect, with cancellation for late results.
