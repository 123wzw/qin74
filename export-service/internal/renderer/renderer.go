package renderer

func calculateBounds(diagram *Diagram) (minX, minY, maxX, maxY float64) {
	minX, minY = float64(1<<63-1), float64(1<<63-1)
	maxX, maxY = float64(-1<<63), float64(-1<<63)

	for _, c := range diagram.Components {
		if c.X < minX {
			minX = c.X
		}
		if c.Y < minY {
			minY = c.Y
		}
		if c.X+c.Width > maxX {
			maxX = c.X + c.Width
		}
		if c.Y+c.Height > maxY {
			maxY = c.Y + c.Height
		}
	}

	for _, conn := range diagram.Connections {
		for _, p := range conn.Points {
			if p.X < minX {
				minX = p.X
			}
			if p.Y < minY {
				minY = p.Y
			}
			if p.X > maxX {
				maxX = p.X
			}
			if p.Y > maxY {
				maxY = p.Y
			}
		}
	}

	if minX == float64(1<<63-1) {
		minX, minY, maxX, maxY = 0, 0, 800, 600
	}

	return minX - padding, minY - padding, maxX + padding, maxY + padding
}

type Renderer interface {
	Render(diagram *Diagram) ([]byte, error)
}
