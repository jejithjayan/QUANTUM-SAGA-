import React, { useEffect, useRef } from 'react'
import Plotly from 'plotly.js-dist-min'

// Renders backend visualization specs or custom Plotly traces in strict QuantumSage dark neon theme (NO BLUE)
export default function PlotlyChart({ spec, customData, customLayout, height = 300 }) {
  const containerRef = useRef(null)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    let traces = []
    let title = ''
    let xLabel = ''
    let yLabel = ''

    if (customData) {
      traces = customData
    } else if (spec) {
      title = spec.title || ''
      xLabel = spec.x_label || ''
      yLabel = spec.y_label || ''

      if (spec.type === 'bar') {
        traces = [
          {
            type: 'bar',
            x: spec.x || [],
            y: spec.y || [],
            marker: {
              color: spec.colors || spec.color || '#ff2d95',
              line: { color: '#ffffff22', width: 1 },
            },
          },
        ]
      } else if (spec.type === 'grouped_bar') {
        traces = (spec.series || []).map((s) => ({
          type: 'bar',
          name: s.name,
          x: spec.x || [],
          y: s.y || [],
          marker: { color: s.color || '#39ff14' },
        }))
      } else if (spec.type === 'line') {
        traces = (spec.series || []).map((s) => ({
          type: 'scatter',
          mode: 'lines+markers',
          name: s.name,
          x: spec.x || [],
          y: s.y || [],
          line: {
            color: s.color || '#ff2d95',
            width: 2.5,
            dash: s.dash || 'solid',
          },
          marker: { size: 5, color: s.color || '#ff2d95' },
        }))
      }
    }

    const layout = {
      title: title
        ? { text: title, font: { family: 'Space Grotesk, sans-serif', size: 14, color: '#f4f4f8' } }
        : undefined,
      paper_bgcolor: 'rgba(0,0,0,0)',
      plot_bgcolor: 'rgba(14,14,22,0.65)',
      font: { family: 'Inter, sans-serif', color: '#c8c8dc', size: 11 },
      margin: { t: title ? 42 : 20, r: 20, b: 48, l: 54 },
      height,
      barmode: spec?.type === 'grouped_bar' ? 'group' : undefined,
      xaxis: {
        title: xLabel,
        gridcolor: 'rgba(255, 45, 149, 0.12)',
        zerolinecolor: 'rgba(255, 45, 149, 0.2)',
      },
      yaxis: {
        title: yLabel,
        gridcolor: 'rgba(255, 45, 149, 0.12)',
        zerolinecolor: 'rgba(255, 45, 149, 0.2)',
      },
      legend: {
        orientation: 'h',
        y: -0.22,
        font: { size: 11, color: '#e4e4f0' },
      },
      ...(customLayout || {}),
    }

    Plotly.react(el, traces, layout, { responsive: true, displayModeBar: false })

    const observer = new ResizeObserver(() => {
      Plotly.Plots.resize(el)
    })
    observer.observe(el)

    return () => {
      observer.disconnect()
      Plotly.purge(el)
    }
  }, [spec, customData, customLayout, height])

  return <div ref={containerRef} className="w-full" />
}
