package renderer

import "math"

const pi = math.Pi

func atan2(y, x float64) float64 {
	return math.Atan2(y, x)
}

func cos(x float64) float64 {
	return math.Cos(x)
}

func sin(x float64) float64 {
	return math.Sin(x)
}

type Point struct {
	X float64 `json:"x"`
	Y float64 `json:"y"`
}

type Component struct {
	ID     string  `json:"id"`
	Type   string  `json:"type"`
	X      float64 `json:"x"`
	Y      float64 `json:"y"`
	Width  float64 `json:"width"`
	Height  float64 `json:"height"`
	Label  string  `json:"label"`
}

type Connection struct {
	ID     string  `json:"id"`
	From   string  `json:"from"`
	To     string  `json:"to"`
	Points []Point `json:"points"`
}

type Diagram struct {
	Components  []Component  `json:"components"`
	Connections []Connection `json:"connections"`
}

const (
	padding     = 50
	arrowSize   = 10
	iconSize    = 32
	borderWidth = 2
)

var componentColors = map[string]struct {
	Fill   string
	Stroke string
}{
	"server":   {"#E8F4FD", "#3498DB"},
	"database": {"#FEF5E7", "#F39C12"},
	"lb":       {"#EAFAF1", "#27AE60"},
	"mq":       {"#F5EEF8", "#8E44AD"},
	"cache":    {"#FDEDEC", "#E74C3C"},
	"gateway":  {"#FEF9E7", "#F1C40F"},
	"client":   {"#EBF5FB", "#5DADE2"},
}

func getComponentColor(ctype string) (fill, stroke string) {
	if c, ok := componentColors[ctype]; ok {
		return c.Fill, c.Stroke
	}
	return "#F5F5F5", "#999999"
}
