import React from 'react'

type CounterProps = {
  count: number
}

export function Counter({ count }: CounterProps) {
  return (
    <div style={{ marginTop: 10, fontSize: 14, opacity: 0.9 }}>
      Artworks viewed: <strong>{count}</strong>
    </div>
  )
}
