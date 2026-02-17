import { Well } from '../types';
import './WellSelector.css';

interface WellSelectorProps {
  wells: Well[];
  selectedWell: Well | null;
  onSelectWell: (well: Well) => void;
}

export function WellSelector({ wells, selectedWell, onSelectWell }: WellSelectorProps) {
  return (
    <div className="well-selector">
      <h3>Select File</h3>
      <div className="well-cards">
        {wells.map(well => (
          <div
            key={well.id}
            className={`well-card ${selectedWell?.id === well.id ? 'selected' : ''}`}
            onClick={() => onSelectWell(well)}
          >
            <div className="well-name">{well.name}</div>
            <div className="well-info">
              <span>Field: {well.field}</span>
              <span>Depth: {well.startDepth.toFixed(0)} - {well.stopDepth.toFixed(0)} ft</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
