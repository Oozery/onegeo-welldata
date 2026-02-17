import { useState, useRef } from 'react';
import './FileUpload.css';

interface FileUploadProps {
  onUploadComplete: () => void;
}

export function FileUpload({ onUploadComplete }: FileUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (file: File) => {
    if (!file.name.endsWith('.las')) {
      setError('Please select a .las file');
      return;
    }

    setUploading(true);
    setError('');
    setMessage('');

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/wells/upload', {
        method: 'POST',
        body: formData
      });

      const data = await res.json();

      if (res.ok) {
        setMessage(`✅ Successfully uploaded: ${data.wellName}`);
        onUploadComplete();
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      } else {
        setError(data.error || 'Upload failed');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  return (
    <div className="file-upload">
      <div 
        className="drop-zone"
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onClick={() => fileInputRef.current?.click()}
      >
        <div className="drop-zone-content">
          <div className="icon">📁</div>
          <p className="title">Upload LAS File</p>
          <p className="subtitle">
            Drag and drop or click to select
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".las"
            onChange={handleChange}
            style={{ display: 'none' }}
          />
        </div>
      </div>

      {uploading && (
        <div className="status uploading">
          <div className="spinner"></div>
          <span>Uploading and parsing...</span>
        </div>
      )}

      {message && (
        <div className="status success">{message}</div>
      )}

      {error && (
        <div className="status error">❌ {error}</div>
      )}
    </div>
  );
}
