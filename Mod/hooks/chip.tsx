import type { ClientModule } from 'claude-code'

// A control for the cell beside the message box, which holds no Button.
const Chip: ClientModule<{ label: string }> = ({ label }, surface) => {
  const { Text } = surface.elements
  surface.onPointer(event => {
    if (event.type === 'down') surface.post('toggle')
  })

  // Not dimmed: dimmed, it went unnoticed down there.
  return <Text>{label}</Text>
}

export default Chip
