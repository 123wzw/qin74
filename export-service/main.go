package main

import (
	"net/http"

	"github.com/archdiagram/export/internal/renderer"
	"github.com/gin-gonic/gin"
)

func main() {
	r := gin.Default()

	r.POST("/export/png", handlePNGExport)
	r.POST("/export/svg", handleSVGExport)

	r.Run(":8080")
}

func handlePNGExport(c *gin.Context) {
	var diagram renderer.Diagram
	if err := c.ShouldBindJSON(&diagram); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	r := renderer.NewPNGRenderer()
	data, err := r.Render(&diagram)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.Data(http.StatusOK, "image/png", data)
}

func handleSVGExport(c *gin.Context) {
	var diagram renderer.Diagram
	if err := c.ShouldBindJSON(&diagram); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	r := renderer.NewSVGRenderer()
	data, err := r.Render(&diagram)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.Data(http.StatusOK, "image/svg+xml", data)
}
