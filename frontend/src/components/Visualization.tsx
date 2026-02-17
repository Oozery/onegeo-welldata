import { useState, useEffect } from 'react';
import Plot from 'react-plotly.js';
import { Well, Curve, MeasurementData } from '../types';
import './Visualization.css';

interface VisualizationProps {
  well: Well;
}

export function Visualization({ well }: VisualizationProps) {
  const [curves, setCurves] = useState<Curve[]>([]);
  const [selectedCurves, setSelectedCurves] = useState<string[]>([]);
  const [data, setData] = useState<MeasurementData | null>(null);
  const [startDepth, setStartDepth] = useState(well.startDepth);
  const [endDepth, setEndDepth] = useState(well.stopDepth);
  const [interpretation, setInterpretation] = useState('');
  const [interpretLoading, setInterpretLoading] = useState(false);
  const [showStats, setShowStats] = useState(false);

  useEffect(() => {
    fetchCurves();
  }, [well.id]);

  useEffect(() => {
    if (selectedCurves.length > 0) {
      fetchData();
    }
  }, [selectedCurves, startDepth, endDepth]);

  const fetchCurves = async () => {
    const res = await fetch(`/api/wells/${well.id}/curves`);
    const json = await res.json();
    setCurves(json.curves);
    // Auto-select first 3 curves
    const defaultCurves = json.curves.slice(0, 3).map((c: Curve) => c.mnemonic);
    setSelectedCurves(defaultCurves);
  };

  const fetchData = async () => {
    const params = new URLSearchParams({
      curves: selectedCurves.join(','),
      startDepth: startDepth.toString(),
      endDepth: endDepth.toString()
    });
    const res = await fetch(`/api/wells/${well.id}/data?${params}`);
    const json = await res.json();
    setData(json);
  };

  const handleCurveToggle = (curveName: string) => {
    setSelectedCurves(prev => 
      prev.includes(curveName)
        ? prev.filter(c => c !== curveName)
        : [...prev, curveName].slice(0, 6) // Max 6 curves
    );
  };

  const requestInterpretation = async () => {
    setInterpretLoading(true);
    setInterpretation('');
    try {
      const res = await fetch(`/api/wells/${well.id}/interpret`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          curves: selectedCurves,
          startDepth,
          endDepth
        })
      });
      const json = await res.json();
      if (res.ok) {
        setInterpretation(json.interpretation);
      } else {
        setInterpretation(`Error: ${json.error || 'Failed to get interpretation'}`);
      }
    } catch (error) {
      setInterpretation('Network error. Please check your connection and try again.');
    } finally {
      setInterpretLoading(false);
    }
  };

  const exportToCSV = () => {
    if (!data) return;

    // Create CSV header
    let csv = 'Depth,' + selectedCurves.join(',') + '\n';

    // Add data rows
    data.depth.forEach((depth, idx) => {
      const row = [depth];
      selectedCurves.forEach(curveName => {
        const value = data.curves[curveName][idx];
        row.push(value !== null ? value : '');
      });
      csv += row.join(',') + '\n';
    });

    // Create download link
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${well.name}_${startDepth}-${endDepth}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  };

  const calculateStats = (values: (number | null)[]) => {
    const validValues = values.filter(v => v !== null) as number[];
    if (validValues.length === 0) return null;

    const sum = validValues.reduce((a, b) => a + b, 0);
    const mean = sum / validValues.length;
    const sorted = [...validValues].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    
    return {
      min: Math.min(...validValues),
      max: Math.max(...validValues),
      mean,
      median,
      count: validValues.length
    };
  };

  const plotData = data ? selectedCurves.map((curveName, idx) => ({
    x: data.curves[curveName],
    y: data.depth,
    type: 'scatter' as const,
    mode: 'lines' as const,
    name: curveName,
    xaxis: `x${idx + 1}`,
    yaxis: 'y',
    line: { width: 1.5 }
  })) : [];

  const layout: any = {
    title: `${well.name} - Well Log Visualization`,
    height: 800,
    yaxis: {
      title: 'Depth (ft)',
      autorange: 'reversed',
      domain: [0, 1]
    },
    grid: {
      rows: 1,
      columns: selectedCurves.length,
      pattern: 'independent'
    },
    showlegend: true,
    legend: { x: 0, y: -0.1, orientation: 'h' }
  };

  // Configure x-axes for each curve
  selectedCurves.forEach((_, idx) => {
    layout[`xaxis${idx + 1}`] = {
      title: selectedCurves[idx],
      anchor: 'y'
    };
  });

  return (
    <div className="visualization">
      <div className="controls">
        <div className="control-section">
          <h4>Select Curves (max 6)</h4>
          <div className="curve-checkboxes">
            {curves.map(curve => (
              <label key={curve.mnemonic} className="curve-checkbox">
                <input
                  type="checkbox"
                  checked={selectedCurves.includes(curve.mnemonic)}
                  onChange={() => handleCurveToggle(curve.mnemonic)}
                  disabled={!selectedCurves.includes(curve.mnemonic) && selectedCurves.length >= 6}
                />
                <span>{curve.mnemonic}</span>
                <span className="curve-unit">({curve.unit})</span>
              </label>
            ))}
          </div>
        </div>

        <div className="control-section">
          <h4>Depth Range</h4>
          <div className="depth-inputs">
            <label>
              Start:
              <input
                type="number"
                value={startDepth}
                onChange={(e) => setStartDepth(parseFloat(e.target.value))}
                step={well.step}
              />
            </label>
            <label>
              End:
              <input
                type="number"
                value={endDepth}
                onChange={(e) => setEndDepth(parseFloat(e.target.value))}
                step={well.step}
              />
            </label>
          </div>
        </div>

        <div className="control-section">
          <h4>AI Interpretation</h4>
          <button 
            onClick={requestInterpretation}
            disabled={interpretLoading || selectedCurves.length === 0}
            className="interpret-btn"
          >
            {interpretLoading ? 'Analyzing...' : '🤖 Request AI Interpretation'}
          </button>
          {interpretation && (
            <div className="interpretation-result">
              <pre>{interpretation}</pre>
            </div>
          )}
        </div>

        <div className="control-section">
          <h4>Export Data</h4>
          <button 
            onClick={exportToCSV}
            disabled={!data || selectedCurves.length === 0}
            className="export-btn"
          >
            📥 Export to CSV
          </button>
          <button 
            onClick={() => setShowStats(!showStats)}
            disabled={!data || selectedCurves.length === 0}
            className="stats-btn"
            style={{ marginTop: '0.5rem' }}
          >
            📊 {showStats ? 'Hide' : 'Show'} Statistics
          </button>
        </div>
      </div>

      {showStats && data && (
        <div className="statistics-panel">
          <h4>Statistical Summary</h4>
          <div className="stats-grid">
            {selectedCurves.map(curveName => {
              const stats = calculateStats(data.curves[curveName]);
              if (!stats) return null;
              
              return (
                <div key={curveName} className="stat-card">
                  <h5>{curveName}</h5>
                  <div className="stat-row">
                    <span>Min:</span>
                    <span>{stats.min.toFixed(2)}</span>
                  </div>
                  <div className="stat-row">
                    <span>Max:</span>
                    <span>{stats.max.toFixed(2)}</span>
                  </div>
                  <div className="stat-row">
                    <span>Mean:</span>
                    <span>{stats.mean.toFixed(2)}</span>
                  </div>
                  <div className="stat-row">
                    <span>Median:</span>
                    <span>{stats.median.toFixed(2)}</span>
                  </div>
                  <div className="stat-row">
                    <span>Points:</span>
                    <span>{stats.count}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {data && selectedCurves.length > 0 && (
        <div className="plot-container">
          <Plot
            data={plotData}
            layout={layout}
            config={{ responsive: true }}
            style={{ width: '100%', height: '100%' }}
          />
        </div>
      )}
    </div>
  );
}
