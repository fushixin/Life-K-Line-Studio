import { Composition, registerRoot } from 'remotion'
import { LifeKlineComposition, type Props } from './Scene'
import { plan } from '../engine'
import { blank } from '../model'
const defaults: Props = { p: blank('预览'), base: '' }
registerRoot(() => (
  <Composition
    id="Life"
    component={LifeKlineComposition}
    defaultProps={defaults}
    calculateMetadata={({ props }) => ({
      width: props.p.video.width,
      height: props.p.video.height,
      fps: props.p.video.fps,
      durationInFrames: plan(props.p).frames,
    })}
  />
))
