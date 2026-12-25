import { cleanup, configure } from '@testing-library/react'
import { afterEach } from 'vitest'

// Lazily loaded views now include the Aceternity components and Motion. When every test file
// runs in parallel, transforming them the first time can exceed the default 1 s wait of
// findBy* queries. The longer wait only affects timing, not what the tests check.
configure({ asyncUtilTimeout: 3000 })

// jsdom has no canvas. The decorative Lines Gradient skips drawing when there is no 2D
// context, so return none instead of letting jsdom log "Not implemented".
HTMLCanvasElement.prototype.getContext = () => null

afterEach(() => {
  cleanup()
})
