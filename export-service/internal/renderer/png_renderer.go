package renderer

import (
	"bytes"
	"image/color"
	"os"
	"path/filepath"
	"runtime"
	"strings"

	"github.com/fogleman/gg"
)

type PNGRenderer struct{}

func NewPNGRenderer() *PNGRenderer {
	return &PNGRenderer{}
}

func (r *PNGRenderer) Render(diagram *Diagram) ([]byte, error) {
	minX, minY, maxX, maxY := calculateBounds(diagram)
	width := int(maxX - minX)
	height := int(maxY - minY)

	dc := gg.NewContext(width, height)
	dc.SetRGB(1, 1, 1)
	dc.Clear()

	dc.Translate(-minX, -minY)

	for _, conn := range diagram.Connections {
		renderPNGConnection(dc, conn)
	}

	for _, comp := range diagram.Components {
		renderPNGComponent(dc, comp)
	}

	var buf bytes.Buffer
	if err := dc.EncodePNG(&buf); err != nil {
		return nil, err
	}

	return buf.Bytes(), nil
}

func parseHexColor(hex string) color.RGBA {
	hex = strings.TrimPrefix(hex, "#")
	var r, g, b uint8
	switch len(hex) {
	case 6:
		r = parseHexByte(hex[0:2])
		g = parseHexByte(hex[2:4])
		b = parseHexByte(hex[4:6])
	case 3:
		r = parseHexByte(hex[0:1] + hex[0:1])
		g = parseHexByte(hex[1:2] + hex[1:2])
		b = parseHexByte(hex[2:3] + hex[2:3])
	default:
		return color.RGBA{128, 128, 128, 255}
	}
	return color.RGBA{r, g, b, 255}
}

func parseHexByte(s string) uint8 {
	var v uint8
	for i := 0; i < len(s); i++ {
		v <<= 4
		c := s[i]
		switch {
		case c >= '0' && c <= '9':
			v += c - '0'
		case c >= 'a' && c <= 'f':
			v += c - 'a' + 10
		case c >= 'A' && c <= 'F':
			v += c - 'A' + 10
		}
	}
	return v
}

func setHexColor(dc *gg.Context, hex string) {
	c := parseHexColor(hex)
	dc.SetColor(c)
}

func renderPNGComponent(dc *gg.Context, c Component) {
	fill, stroke := getComponentColor(c.Type)

	setHexColor(dc, fill)
	dc.DrawRoundedRectangle(c.X, c.Y, c.Width, c.Height, 8)
	dc.Fill()

	setHexColor(dc, stroke)
	dc.SetLineWidth(float64(borderWidth))
	dc.DrawRoundedRectangle(c.X, c.Y, c.Width, c.Height, 8)
	dc.Stroke()

	iconX := c.X + c.Width/2
	iconY := c.Y + c.Height/2 - 10
	renderPNGIcon(dc, c.Type, iconX, iconY, stroke)

	dc.SetRGB(0.2, 0.2, 0.2)
	if err := dc.LoadFontFace(getFontPath(), 12); err == nil {
		dc.DrawStringAnchored(c.Label, c.X+c.Width/2, c.Y+c.Height-15, 0.5, 0.5)
	}
}

func getFontPath() string {
	var fontDirs []string

	switch runtime.GOOS {
	case "windows":
		windir := os.Getenv("WINDIR")
		if windir != "" {
			fontDirs = append(fontDirs, filepath.Join(windir, "Fonts"))
		}
	case "darwin":
		fontDirs = []string{
			"/System/Library/Fonts",
			"/Library/Fonts",
			filepath.Join(os.Getenv("HOME"), "Library/Fonts"),
		}
	default:
		fontDirs = []string{
			"/usr/share/fonts",
			"/usr/local/share/fonts",
			filepath.Join(os.Getenv("HOME"), ".fonts"),
		}
	}

	fontCandidates := []string{
		"arial.ttf",
		"Arial.ttf",
		"msyh.ttc",
		"msyh.ttf",
		"simhei.ttf",
		"simsun.ttc",
		"DejaVuSans.ttf",
		"FreeSans.ttf",
		"Helvetica.ttf",
	}

	for _, dir := range fontDirs {
		for _, font := range fontCandidates {
			path := filepath.Join(dir, font)
			if _, err := os.Stat(path); err == nil {
				return path
			}
		}
	}

	return ""
}

func renderPNGIcon(dc *gg.Context, ctype string, x, y float64, color string) {
	setHexColor(dc, color)
	hs := iconSize / 2

	switch ctype {
	case "server":
		dc.DrawRoundedRectangle(x-hs, y-hs+4, iconSize, 6, 1)
		dc.Fill()
		dc.DrawRoundedRectangle(x-hs, y-hs+14, iconSize, 6, 1)
		dc.Fill()
		dc.DrawCircle(x+hs-6, y-hs+7, 2)
		dc.Fill()
		dc.DrawCircle(x+hs-6, y-hs+17, 2)
		dc.Fill()
	case "database":
		dc.SetLineWidth(2)
		dc.DrawEllipse(x, y-hs+8, hs, 5)
		dc.Stroke()
		dc.DrawLine(x-hs, y-hs+8, x-hs, y+hs-2)
		dc.Stroke()
		dc.DrawLine(x+hs, y-hs+8, x+hs, y+hs-2)
		dc.Stroke()
		dc.DrawEllipse(x, y+hs-2, hs, 5)
		dc.Stroke()
		dc.SetLineWidth(1.5)
		dc.DrawEllipse(x, y-hs+18, hs, 3)
		dc.Stroke()
	case "lb":
		dc.SetLineWidth(2)
		dc.DrawRoundedRectangle(x-hs, y-hs, iconSize, iconSize, 4)
		dc.Stroke()
		dc.DrawLine(x-hs+4, y-hs+8, x+hs-4, y-hs+8)
		dc.Stroke()
		dc.DrawLine(x-hs+4, y, x+hs-4, y)
		dc.Stroke()
		dc.DrawLine(x-hs+4, y+hs-8, x+hs-4, y+hs-8)
		dc.Stroke()
	case "mq":
		dc.SetLineWidth(2)
		dc.DrawRoundedRectangle(x-hs, y-hs+6, iconSize, iconSize-12, 3)
		dc.Stroke()
		dc.MoveTo(x-hs+6, y-hs+10)
		dc.LineTo(x-hs+14, y)
		dc.LineTo(x-hs+6, y+hs-10)
		dc.ClosePath()
		dc.Fill()
		dc.MoveTo(x+hs-6, y-hs+10)
		dc.LineTo(x+hs-14, y)
		dc.LineTo(x+hs-6, y+hs-10)
		dc.ClosePath()
		dc.Fill()
	case "cache":
		dc.SetLineWidth(2)
		dc.DrawRoundedRectangle(x-hs+2, y-hs+8, iconSize-4, iconSize-16, 2)
		dc.Stroke()
		dc.SetLineWidth(1.5)
		dc.DrawLine(x-hs+6, y-hs+14, x+hs-6, y-hs+14)
		dc.Stroke()
		dc.DrawLine(x-hs+6, y-hs+20, x+hs-6, y-hs+20)
		dc.Stroke()
		dc.SetLineWidth(2)
		dc.MoveTo(x-hs+4, y+hs-8)
		dc.QuadraticTo(x, y+hs-14, x+hs-4, y+hs-8)
		dc.Stroke()
	case "gateway":
		dc.SetLineWidth(2)
		dc.MoveTo(x, y-hs)
		dc.LineTo(x+hs, y)
		dc.LineTo(x, y+hs)
		dc.LineTo(x-hs, y)
		dc.ClosePath()
		dc.Stroke()
		dc.DrawCircle(x, y, 8)
		dc.Stroke()
	case "client":
		dc.SetLineWidth(2)
		dc.DrawRoundedRectangle(x-hs+4, y-hs, iconSize-8, iconSize-10, 3)
		dc.Stroke()
		dc.DrawRoundedRectangle(x-hs+10, y+hs-8, iconSize-20, 6, 1)
		dc.Fill()
		dc.DrawRoundedRectangle(x-hs+14, y+hs-4, iconSize-28, 4, 1)
		dc.Fill()
	default:
		dc.DrawRectangle(x-hs, y-hs, iconSize, iconSize)
		dc.Fill()
	}
}

func renderPNGConnection(dc *gg.Context, conn Connection) {
	if len(conn.Points) < 2 {
		return
	}

	dc.SetRGB(0.4, 0.4, 0.4)
	dc.SetLineWidth(2)
	dc.SetLineCapRound()
	dc.SetLineJoinRound()

	dc.MoveTo(conn.Points[0].X, conn.Points[0].Y)
	for i := 1; i < len(conn.Points); i++ {
		dc.LineTo(conn.Points[i].X, conn.Points[i].Y)
	}
	dc.Stroke()

	lastIdx := len(conn.Points) - 1
	renderPNGArrow(dc, conn.Points[lastIdx-1], conn.Points[lastIdx])
}

func renderPNGArrow(dc *gg.Context, p1, p2 Point) {
	dx := p2.X - p1.X
	dy := p2.Y - p1.Y
	angle := atan2(dy, dx)

	p3X := p2.X - arrowSize*cos(angle-pi/6)
	p3Y := p2.Y - arrowSize*sin(angle-pi/6)
	p4X := p2.X - arrowSize*cos(angle+pi/6)
	p4Y := p2.Y - arrowSize*sin(angle+pi/6)

	dc.SetRGB(0.4, 0.4, 0.4)
	dc.MoveTo(p2.X, p2.Y)
	dc.LineTo(p3X, p3Y)
	dc.LineTo(p4X, p4Y)
	dc.ClosePath()
	dc.Fill()
}
