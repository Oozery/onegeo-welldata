import { useState, useEffect } from 'react';
import { FileUpload } from './components/FileUpload';
import { WellSelector } from './components/WellSelector';
import { Visualization } from './components/Visualization';
import { Chatbot } from './components/Chatbot';
import { Well } from './types';
import './App.css';

function App() {
  const [wells, setWells] = useState<Well[]>([]);
  const [selectedWell, setSelectedWell] = useState<Well | null>(null);
  const [view, setView] = useState<'upload' | 'analyze' | 'chat'>('upload');

  useEffect(() => {
    fetchWells();
  }, []);

  const fetchWells = async () => {
    try {
      const res = await fetch('/api/wells');
      const data = await res.json();
      setWells(data.wells);
    } catch (error) {
      console.error('Failed to fetch wells:', error);
    }
  };

  const handleUploadComplete = () => {
    fetchWells();
    setView('analyze');
  };

  return (
    <div className="app">
      <header className="header">
        <h1>🛢️ Well-Log Data Analyzer</h1>
        <nav>
          <button 
            className={view === 'upload' ? 'active' : ''}
            onClick={() => setView('upload')}
          >
            Upload
          </button>
          <button 
            className={view === 'analyze' ? 'active' : ''}
            onClick={() => setView('analyze')}
            disabled={wells.length === 0}
          >
            Analyze
          </button>
          <button 
            className={view === 'chat' ? 'active' : ''}
            onClick={() => setView('chat')}
            disabled={wells.length === 0}
          >
            Chat
          </button>
        </nav>
      </header>

      <main className="main">
        {view === 'upload' && (
          <div className="upload-view">
            <FileUpload onUploadComplete={handleUploadComplete} />
            {wells.length > 0 && (
              <div className="wells-list">
                <h3>Uploaded Wells ({wells.length})</h3>
                <ul>
                  {wells.map(well => (
                    <li key={well.id}>
                      <strong>{well.name}</strong> - {well.field} 
                      <span className="depth-range">
                        ({well.startDepth.toFixed(0)} - {well.stopDepth.toFixed(0)} ft)
                      </span>
                      <span className="well-date">
                        {new Date(well.uploadDate).toLocaleDateString()}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {view === 'analyze' && (
          <div className="analyze-view">
            <WellSelector 
              wells={wells}
              selectedWell={selectedWell}
              onSelectWell={setSelectedWell}
            />
            {selectedWell && <Visualization well={selectedWell} />}
          </div>
        )}

        {view === 'chat' && (
          <div className="chat-view">
            <WellSelector 
              wells={wells}
              selectedWell={selectedWell}
              onSelectWell={setSelectedWell}
            />
            {selectedWell && <Chatbot well={selectedWell} />}
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
