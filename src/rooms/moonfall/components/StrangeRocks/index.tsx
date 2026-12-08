import type {LyingRock} from '../../rocks.ts'

import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import Pickup from '#component/Pickup'
import {environmentSeed} from '#src/lib/gameSeed.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

import strangeRocks from '../../rocks.ts'

/** The strange rocks lying loose in the crater, as this game’s seed deals them, each to pick up and throw. In the crater’s own frame, like the crater. */
export default function StrangeRocks() {
  const rocks = useMemo(() => strangeRocks(environmentSeed), [])
  return rocks.map(lying => <Rock key={lying.rock.id} {...lying} />)
}

function Rock({position, rock, rotation}: LyingRock) {
  const model = useDisposable(useMemo(() => rock.createModel(graphicsProfile.curveDetail), [rock]))
  return <Pickup item={rock} model={model} position={position} rotation={rotation} />
}
