package renderer

import (
	"encoding/xml"
	"fmt"
	"strings"
)

type svgElement struct {
	XMLName  xml.Name
	Attrs    []xml.Attr   `xml:",any,attr"`
	Content  string       `xml:",chardata"`
	Children []*svgElement `xml:",any"`
}

type SVGRenderer struct{}

func NewSVGRenderer() *SVGRenderer {
	return &SVGRenderer{}
}

func (r *SVGRenderer) Render(diagram *Diagram) ([]byte, error) {
	minX, minY, maxX, maxY := calculateBounds(diagram)
	width := maxX - minX
	height := maxY - minY

	svg := &svgElement{
		XMLName: xml.Name{Local: "svg"},
		Attrs: []xml.Attr{
			{Name: xml.Name{Local: "xmlns"}, Value: "http://www.w3.org/2000/svg"},
			{Name: xml.Name{Local: "width"}, Value: fmt.Sprintf("%f", width)},
			{Name: xml.Name{Local: "height"}, Value: fmt.Sprintf("%f", height)},
			{Name: xml.Name{Local: "viewBox"}, Value: fmt.Sprintf("%f %f %f %f", minX, minY, width, height)},
		},
	}

	bg := &svgElement{
		XMLName: xml.Name{Local: "rect"},
		Attrs: []xml.Attr{
			{Name: xml.Name{Local: "x"}, Value: fmt.Sprintf("%f", minX)},
			{Name: xml.Name{Local: "y"}, Value: fmt.Sprintf("%f", minY)},
			{Name: xml.Name{Local: "width"}, Value: fmt.Sprintf("%f", width)},
			{Name: xml.Name{Local: "height"}, Value: fmt.Sprintf("%f", height)},
			{Name: xml.Name{Local: "fill"}, Value: "#FFFFFF"},
		},
	}
	svg.Children = append(svg.Children, bg)

	for _, conn := range diagram.Connections {
		connElems := renderSVGConnection(conn)
		svg.Children = append(svg.Children, connElems...)
	}

	for _, comp := range diagram.Components {
		compElems := renderSVGComponent(comp)
		svg.Children = append(svg.Children, compElems...)
	}

	output, err := xml.MarshalIndent(svg, "", "  ")
	if err != nil {
		return nil, err
	}

	return []byte(xml.Header + string(output)), nil
}

func renderSVGComponent(c Component) []*svgElement {
	fill, stroke := getComponentColor(c.Type)
	var result []*svgElement

	rect := &svgElement{
		XMLName: xml.Name{Local: "rect"},
		Attrs: []xml.Attr{
			{Name: xml.Name{Local: "x"}, Value: fmt.Sprintf("%f", c.X)},
			{Name: xml.Name{Local: "y"}, Value: fmt.Sprintf("%f", c.Y)},
			{Name: xml.Name{Local: "width"}, Value: fmt.Sprintf("%f", c.Width)},
			{Name: xml.Name{Local: "height"}, Value: fmt.Sprintf("%f", c.Height)},
			{Name: xml.Name{Local: "rx"}, Value: "8"},
			{Name: xml.Name{Local: "ry"}, Value: "8"},
			{Name: xml.Name{Local: "fill"}, Value: fill},
			{Name: xml.Name{Local: "stroke"}, Value: stroke},
			{Name: xml.Name{Local: "stroke-width"}, Value: fmt.Sprintf("%d", borderWidth)},
		},
	}
	result = append(result, rect)

	iconX := c.X + c.Width/2
	iconY := c.Y + c.Height/2 - 10
	icon := renderSVGIcon(c.Type, iconX, iconY, stroke)
	result = append(result, icon)

	label := &svgElement{
		XMLName: xml.Name{Local: "text"},
		Attrs: []xml.Attr{
			{Name: xml.Name{Local: "x"}, Value: fmt.Sprintf("%f", c.X+c.Width/2)},
			{Name: xml.Name{Local: "y"}, Value: fmt.Sprintf("%f", c.Y+c.Height-15)},
			{Name: xml.Name{Local: "text-anchor"}, Value: "middle"},
			{Name: xml.Name{Local: "font-family"}, Value: "Arial, sans-serif"},
			{Name: xml.Name{Local: "font-size"}, Value: "12"},
			{Name: xml.Name{Local: "fill"}, Value: "#333333"},
		},
		Content: c.Label,
	}
	result = append(result, label)

	return result
}

func renderSVGIcon(ctype string, x, y float64, color string) *svgElement {
	iconGroup := &svgElement{
		XMLName: xml.Name{Local: "g"},
		Attrs: []xml.Attr{
			{Name: xml.Name{Local: "transform"}, Value: fmt.Sprintf("translate(%f, %f)", x, y)},
			{Name: xml.Name{Local: "fill"}, Value: color},
		},
	}

	hs := iconSize / 2

	switch ctype {
	case "server":
		iconGroup.Children = append(iconGroup.Children,
			&svgElement{
				XMLName: xml.Name{Local: "rect"},
				Attrs: []xml.Attr{
					{Name: xml.Name{Local: "x"}, Value: fmt.Sprintf("%f", -hs)},
					{Name: xml.Name{Local: "y"}, Value: fmt.Sprintf("%f", -hs+4)},
					{Name: xml.Name{Local: "width"}, Value: fmt.Sprintf("%f", iconSize)},
					{Name: xml.Name{Local: "height"}, Value: "6"},
					{Name: xml.Name{Local: "rx"}, Value: "1"},
					{Name: xml.Name{Local: "fill"}, Value: color},
				},
			},
			&svgElement{
				XMLName: xml.Name{Local: "rect"},
				Attrs: []xml.Attr{
					{Name: xml.Name{Local: "x"}, Value: fmt.Sprintf("%f", -hs)},
					{Name: xml.Name{Local: "y"}, Value: fmt.Sprintf("%f", -hs+14)},
					{Name: xml.Name{Local: "width"}, Value: fmt.Sprintf("%f", iconSize)},
					{Name: xml.Name{Local: "height"}, Value: "6"},
					{Name: xml.Name{Local: "rx"}, Value: "1"},
					{Name: xml.Name{Local: "fill"}, Value: color},
				},
			},
			&svgElement{
				XMLName: xml.Name{Local: "circle"},
				Attrs: []xml.Attr{
					{Name: xml.Name{Local: "cx"}, Value: fmt.Sprintf("%f", hs-6)},
					{Name: xml.Name{Local: "cy"}, Value: fmt.Sprintf("%f", -hs+7)},
					{Name: xml.Name{Local: "r"}, Value: "2"},
					{Name: xml.Name{Local: "fill"}, Value: color},
				},
			},
			&svgElement{
				XMLName: xml.Name{Local: "circle"},
				Attrs: []xml.Attr{
					{Name: xml.Name{Local: "cx"}, Value: fmt.Sprintf("%f", hs-6)},
					{Name: xml.Name{Local: "cy"}, Value: fmt.Sprintf("%f", -hs+17)},
					{Name: xml.Name{Local: "r"}, Value: "2"},
					{Name: xml.Name{Local: "fill"}, Value: color},
				},
			},
		)
	case "database":
		iconGroup.Children = append(iconGroup.Children,
			&svgElement{
				XMLName: xml.Name{Local: "ellipse"},
				Attrs: []xml.Attr{
					{Name: xml.Name{Local: "cx"}, Value: "0"},
					{Name: xml.Name{Local: "cy"}, Value: fmt.Sprintf("%f", -hs+8)},
					{Name: xml.Name{Local: "rx"}, Value: fmt.Sprintf("%f", hs)},
					{Name: xml.Name{Local: "ry"}, Value: "5"},
					{Name: xml.Name{Local: "fill"}, Value: "none"},
					{Name: xml.Name{Local: "stroke"}, Value: color},
					{Name: xml.Name{Local: "stroke-width"}, Value: "2"},
				},
			},
			&svgElement{
				XMLName: xml.Name{Local: "path"},
				Attrs: []xml.Attr{
					{Name: xml.Name{Local: "d"}, Value: fmt.Sprintf("M %f %f L %f %f", -hs, -hs+8, -hs, hs-2)},
					{Name: xml.Name{Local: "stroke"}, Value: color},
					{Name: xml.Name{Local: "stroke-width"}, Value: "2"},
					{Name: xml.Name{Local: "fill"}, Value: "none"},
				},
			},
			&svgElement{
				XMLName: xml.Name{Local: "path"},
				Attrs: []xml.Attr{
					{Name: xml.Name{Local: "d"}, Value: fmt.Sprintf("M %f %f L %f %f", hs, -hs+8, hs, hs-2)},
					{Name: xml.Name{Local: "stroke"}, Value: color},
					{Name: xml.Name{Local: "stroke-width"}, Value: "2"},
					{Name: xml.Name{Local: "fill"}, Value: "none"},
				},
			},
			&svgElement{
				XMLName: xml.Name{Local: "ellipse"},
				Attrs: []xml.Attr{
					{Name: xml.Name{Local: "cx"}, Value: "0"},
					{Name: xml.Name{Local: "cy"}, Value: fmt.Sprintf("%f", hs-2)},
					{Name: xml.Name{Local: "rx"}, Value: fmt.Sprintf("%f", hs)},
					{Name: xml.Name{Local: "ry"}, Value: "5"},
					{Name: xml.Name{Local: "fill"}, Value: "none"},
					{Name: xml.Name{Local: "stroke"}, Value: color},
					{Name: xml.Name{Local: "stroke-width"}, Value: "2"},
				},
			},
			&svgElement{
				XMLName: xml.Name{Local: "ellipse"},
				Attrs: []xml.Attr{
					{Name: xml.Name{Local: "cx"}, Value: "0"},
					{Name: xml.Name{Local: "cy"}, Value: fmt.Sprintf("%f", -hs+18)},
					{Name: xml.Name{Local: "rx"}, Value: fmt.Sprintf("%f", hs)},
					{Name: xml.Name{Local: "ry"}, Value: "3"},
					{Name: xml.Name{Local: "fill"}, Value: "none"},
					{Name: xml.Name{Local: "stroke"}, Value: color},
					{Name: xml.Name{Local: "stroke-width"}, Value: "1.5"},
				},
			},
		)
	case "lb":
		iconGroup.Children = append(iconGroup.Children,
			&svgElement{
				XMLName: xml.Name{Local: "rect"},
				Attrs: []xml.Attr{
					{Name: xml.Name{Local: "x"}, Value: fmt.Sprintf("%f", -hs)},
					{Name: xml.Name{Local: "y"}, Value: fmt.Sprintf("%f", -hs)},
					{Name: xml.Name{Local: "width"}, Value: fmt.Sprintf("%f", iconSize)},
					{Name: xml.Name{Local: "height"}, Value: fmt.Sprintf("%f", iconSize)},
					{Name: xml.Name{Local: "rx"}, Value: "4"},
					{Name: xml.Name{Local: "fill"}, Value: "none"},
					{Name: xml.Name{Local: "stroke"}, Value: color},
					{Name: xml.Name{Local: "stroke-width"}, Value: "2"},
				},
			},
			&svgElement{
				XMLName: xml.Name{Local: "line"},
				Attrs: []xml.Attr{
					{Name: xml.Name{Local: "x1"}, Value: fmt.Sprintf("%f", -hs+4)},
					{Name: xml.Name{Local: "y1"}, Value: fmt.Sprintf("%f", -hs+8)},
					{Name: xml.Name{Local: "x2"}, Value: fmt.Sprintf("%f", hs-4)},
					{Name: xml.Name{Local: "y2"}, Value: fmt.Sprintf("%f", -hs+8)},
					{Name: xml.Name{Local: "stroke"}, Value: color},
					{Name: xml.Name{Local: "stroke-width"}, Value: "2"},
				},
			},
			&svgElement{
				XMLName: xml.Name{Local: "line"},
				Attrs: []xml.Attr{
					{Name: xml.Name{Local: "x1"}, Value: fmt.Sprintf("%f", -hs+4)},
					{Name: xml.Name{Local: "y1"}, Value: "0"},
					{Name: xml.Name{Local: "x2"}, Value: fmt.Sprintf("%f", hs-4)},
					{Name: xml.Name{Local: "y2"}, Value: "0"},
					{Name: xml.Name{Local: "stroke"}, Value: color},
					{Name: xml.Name{Local: "stroke-width"}, Value: "2"},
				},
			},
			&svgElement{
				XMLName: xml.Name{Local: "line"},
				Attrs: []xml.Attr{
					{Name: xml.Name{Local: "x1"}, Value: fmt.Sprintf("%f", -hs+4)},
					{Name: xml.Name{Local: "y1"}, Value: fmt.Sprintf("%f", hs-8)},
					{Name: xml.Name{Local: "x2"}, Value: fmt.Sprintf("%f", hs-4)},
					{Name: xml.Name{Local: "y2"}, Value: fmt.Sprintf("%f", hs-8)},
					{Name: xml.Name{Local: "stroke"}, Value: color},
					{Name: xml.Name{Local: "stroke-width"}, Value: "2"},
				},
			},
		)
	case "mq":
		iconGroup.Children = append(iconGroup.Children,
			&svgElement{
				XMLName: xml.Name{Local: "rect"},
				Attrs: []xml.Attr{
					{Name: xml.Name{Local: "x"}, Value: fmt.Sprintf("%f", -hs)},
					{Name: xml.Name{Local: "y"}, Value: fmt.Sprintf("%f", -hs+6)},
					{Name: xml.Name{Local: "width"}, Value: fmt.Sprintf("%f", iconSize)},
					{Name: xml.Name{Local: "height"}, Value: fmt.Sprintf("%f", iconSize-12)},
					{Name: xml.Name{Local: "rx"}, Value: "3"},
					{Name: xml.Name{Local: "fill"}, Value: "none"},
					{Name: xml.Name{Local: "stroke"}, Value: color},
					{Name: xml.Name{Local: "stroke-width"}, Value: "2"},
				},
			},
			&svgElement{
				XMLName: xml.Name{Local: "path"},
				Attrs: []xml.Attr{
					{Name: xml.Name{Local: "d"}, Value: fmt.Sprintf("M %f %f L %f %f L %f %f L %f %f Z", -hs+6, -hs+10, -hs+14, 0, -hs+6, hs-10, -hs+6, -hs+10)},
					{Name: xml.Name{Local: "fill"}, Value: color},
				},
			},
			&svgElement{
				XMLName: xml.Name{Local: "path"},
				Attrs: []xml.Attr{
					{Name: xml.Name{Local: "d"}, Value: fmt.Sprintf("M %f %f L %f %f L %f %f L %f %f Z", hs-6, -hs+10, hs-14, 0, hs-6, hs-10, hs-6, -hs+10)},
					{Name: xml.Name{Local: "fill"}, Value: color},
				},
			},
		)
	case "cache":
		iconGroup.Children = append(iconGroup.Children,
			&svgElement{
				XMLName: xml.Name{Local: "rect"},
				Attrs: []xml.Attr{
					{Name: xml.Name{Local: "x"}, Value: fmt.Sprintf("%f", -hs+2)},
					{Name: xml.Name{Local: "y"}, Value: fmt.Sprintf("%f", -hs+8)},
					{Name: xml.Name{Local: "width"}, Value: fmt.Sprintf("%f", iconSize-4)},
					{Name: xml.Name{Local: "height"}, Value: fmt.Sprintf("%f", iconSize-16)},
					{Name: xml.Name{Local: "rx"}, Value: "2"},
					{Name: xml.Name{Local: "fill"}, Value: "none"},
					{Name: xml.Name{Local: "stroke"}, Value: color},
					{Name: xml.Name{Local: "stroke-width"}, Value: "2"},
				},
			},
			&svgElement{
				XMLName: xml.Name{Local: "line"},
				Attrs: []xml.Attr{
					{Name: xml.Name{Local: "x1"}, Value: fmt.Sprintf("%f", -hs+6)},
					{Name: xml.Name{Local: "y1"}, Value: fmt.Sprintf("%f", -hs+14)},
					{Name: xml.Name{Local: "x2"}, Value: fmt.Sprintf("%f", hs-6)},
					{Name: xml.Name{Local: "y2"}, Value: fmt.Sprintf("%f", -hs+14)},
					{Name: xml.Name{Local: "stroke"}, Value: color},
					{Name: xml.Name{Local: "stroke-width"}, Value: "1.5"},
				},
			},
			&svgElement{
				XMLName: xml.Name{Local: "line"},
				Attrs: []xml.Attr{
					{Name: xml.Name{Local: "x1"}, Value: fmt.Sprintf("%f", -hs+6)},
					{Name: xml.Name{Local: "y1"}, Value: fmt.Sprintf("%f", -hs+20)},
					{Name: xml.Name{Local: "x2"}, Value: fmt.Sprintf("%f", hs-6)},
					{Name: xml.Name{Local: "y2"}, Value: fmt.Sprintf("%f", -hs+20)},
					{Name: xml.Name{Local: "stroke"}, Value: color},
					{Name: xml.Name{Local: "stroke-width"}, Value: "1.5"},
				},
			},
			&svgElement{
				XMLName: xml.Name{Local: "path"},
				Attrs: []xml.Attr{
					{Name: xml.Name{Local: "d"}, Value: fmt.Sprintf("M %f %f Q 0 %f %f %f", -hs+4, hs-8, hs-14, hs-4, hs-8)},
					{Name: xml.Name{Local: "fill"}, Value: "none"},
					{Name: xml.Name{Local: "stroke"}, Value: color},
					{Name: xml.Name{Local: "stroke-width"}, Value: "2"},
				},
			},
		)
	case "gateway":
		iconGroup.Children = append(iconGroup.Children,
			&svgElement{
				XMLName: xml.Name{Local: "polygon"},
				Attrs: []xml.Attr{
					{Name: xml.Name{Local: "points"}, Value: fmt.Sprintf("0,%f %f,0 0,%f %f,0", -hs, hs, hs, -hs)},
					{Name: xml.Name{Local: "fill"}, Value: "none"},
					{Name: xml.Name{Local: "stroke"}, Value: color},
					{Name: xml.Name{Local: "stroke-width"}, Value: "2"},
				},
			},
			&svgElement{
				XMLName: xml.Name{Local: "circle"},
				Attrs: []xml.Attr{
					{Name: xml.Name{Local: "cx"}, Value: "0"},
					{Name: xml.Name{Local: "cy"}, Value: "0"},
					{Name: xml.Name{Local: "r"}, Value: "8"},
					{Name: xml.Name{Local: "fill"}, Value: "none"},
					{Name: xml.Name{Local: "stroke"}, Value: color},
					{Name: xml.Name{Local: "stroke-width"}, Value: "2"},
				},
			},
		)
	case "client":
		iconGroup.Children = append(iconGroup.Children,
			&svgElement{
				XMLName: xml.Name{Local: "rect"},
				Attrs: []xml.Attr{
					{Name: xml.Name{Local: "x"}, Value: fmt.Sprintf("%f", -hs+4)},
					{Name: xml.Name{Local: "y"}, Value: fmt.Sprintf("%f", -hs)},
					{Name: xml.Name{Local: "width"}, Value: fmt.Sprintf("%f", iconSize-8)},
					{Name: xml.Name{Local: "height"}, Value: fmt.Sprintf("%f", iconSize-10)},
					{Name: xml.Name{Local: "rx"}, Value: "3"},
					{Name: xml.Name{Local: "fill"}, Value: "none"},
					{Name: xml.Name{Local: "stroke"}, Value: color},
					{Name: xml.Name{Local: "stroke-width"}, Value: "2"},
				},
			},
			&svgElement{
				XMLName: xml.Name{Local: "rect"},
				Attrs: []xml.Attr{
					{Name: xml.Name{Local: "x"}, Value: fmt.Sprintf("%f", -hs+10)},
					{Name: xml.Name{Local: "y"}, Value: fmt.Sprintf("%f", hs-8)},
					{Name: xml.Name{Local: "width"}, Value: fmt.Sprintf("%f", iconSize-20)},
					{Name: xml.Name{Local: "height"}, Value: "6"},
					{Name: xml.Name{Local: "rx"}, Value: "1"},
					{Name: xml.Name{Local: "fill"}, Value: color},
				},
			},
			&svgElement{
				XMLName: xml.Name{Local: "rect"},
				Attrs: []xml.Attr{
					{Name: xml.Name{Local: "x"}, Value: fmt.Sprintf("%f", -hs+14)},
					{Name: xml.Name{Local: "y"}, Value: fmt.Sprintf("%f", hs-4)},
					{Name: xml.Name{Local: "width"}, Value: fmt.Sprintf("%f", iconSize-28)},
					{Name: xml.Name{Local: "height"}, Value: "4"},
					{Name: xml.Name{Local: "rx"}, Value: "1"},
					{Name: xml.Name{Local: "fill"}, Value: color},
				},
			},
		)
	default:
		iconGroup.Children = append(iconGroup.Children,
			&svgElement{
				XMLName: xml.Name{Local: "rect"},
				Attrs: []xml.Attr{
					{Name: xml.Name{Local: "x"}, Value: fmt.Sprintf("%f", -hs)},
					{Name: xml.Name{Local: "y"}, Value: fmt.Sprintf("%f", -hs)},
					{Name: xml.Name{Local: "width"}, Value: fmt.Sprintf("%f", iconSize)},
					{Name: xml.Name{Local: "height"}, Value: fmt.Sprintf("%f", iconSize)},
					{Name: xml.Name{Local: "fill"}, Value: color},
				},
			},
		)
	}

	return iconGroup
}

func renderSVGConnection(conn Connection) []*svgElement {
	if len(conn.Points) < 2 {
		return nil
	}

	var result []*svgElement
	var pathParts []string

	pathParts = append(pathParts, fmt.Sprintf("M %f %f", conn.Points[0].X, conn.Points[0].Y))
	for i := 1; i < len(conn.Points); i++ {
		pathParts = append(pathParts, fmt.Sprintf("L %f %f", conn.Points[i].X, conn.Points[i].Y))
	}

	path := &svgElement{
		XMLName: xml.Name{Local: "path"},
		Attrs: []xml.Attr{
			{Name: xml.Name{Local: "d"}, Value: strings.Join(pathParts, " ")},
			{Name: xml.Name{Local: "fill"}, Value: "none"},
			{Name: xml.Name{Local: "stroke"}, Value: "#666666"},
			{Name: xml.Name{Local: "stroke-width"}, Value: "2"},
			{Name: xml.Name{Local: "stroke-linecap"}, Value: "round"},
			{Name: xml.Name{Local: "stroke-linejoin"}, Value: "round"},
		},
	}
	result = append(result, path)

	lastIdx := len(conn.Points) - 1
	arrow := renderSVGArrow(conn.Points[lastIdx-1], conn.Points[lastIdx])
	result = append(result, arrow)

	return result
}

func renderSVGArrow(p1, p2 Point) *svgElement {
	dx := p2.X - p1.X
	dy := p2.Y - p1.Y
	angle := atan2(dy, dx)

	p3X := p2.X - arrowSize*cos(angle-pi/6)
	p3Y := p2.Y - arrowSize*sin(angle-pi/6)
	p4X := p2.X - arrowSize*cos(angle+pi/6)
	p4Y := p2.Y - arrowSize*sin(angle+pi/6)

	return &svgElement{
		XMLName: xml.Name{Local: "polygon"},
		Attrs: []xml.Attr{
			{Name: xml.Name{Local: "points"}, Value: fmt.Sprintf("%f,%f %f,%f %f,%f", p2.X, p2.Y, p3X, p3Y, p4X, p4Y)},
			{Name: xml.Name{Local: "fill"}, Value: "#666666"},
		},
	}
}
