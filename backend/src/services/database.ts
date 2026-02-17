import fs from 'fs';
import path from 'path';
import { Well, Curve, MeasurementData } from '../types';

interface Database {
  wells: Well[];
  curves: { [wellId: number]: Curve[] };
  measurements: { [wellId: number]: any[] };
}

export class DatabaseService {
  private dbPath: string;
  private db: Database;

  constructor(dbPath: string) {
    this.dbPath = dbPath;
    this.db = this.loadDatabase();
  }

  private loadDatabase(): Database {
    if (fs.existsSync(this.dbPath)) {
      const data = fs.readFileSync(this.dbPath, 'utf-8');
      return JSON.parse(data);
    }
    return { wells: [], curves: {}, measurements: {} };
  }

  private saveDatabase(): void {
    const dir = path.dirname(this.dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(this.dbPath, JSON.stringify(this.db, null, 2));
  }

  createWell(wellData: Omit<Well, 'id'>): number {
    const id = this.db.wells.length > 0 
      ? Math.max(...this.db.wells.map(w => w.id)) + 1 
      : 1;
    
    const well: Well = { id, ...wellData };
    this.db.wells.push(well);
    this.saveDatabase();
    return id;
  }

  getWells(): Well[] {
    return this.db.wells;
  }

  getWell(wellId: number): Well | null {
    return this.db.wells.find(w => w.id === wellId) || null;
  }

  createCurves(wellId: number, curves: Curve[]): void {
    this.db.curves[wellId] = curves;
    this.saveDatabase();
  }

  getCurves(wellId: number): Curve[] {
    return this.db.curves[wellId] || [];
  }

  createMeasurements(wellId: number, measurements: any[]): void {
    this.db.measurements[wellId] = measurements;
    this.saveDatabase();
  }

  getMeasurements(
    wellId: number,
    curveNames?: string[],
    startDepth?: number,
    endDepth?: number
  ): MeasurementData {
    let data = this.db.measurements[wellId] || [];
    
    // Filter by depth range
    if (startDepth !== undefined || endDepth !== undefined) {
      data = data.filter(d => {
        const depth = d.Depth;
        if (startDepth !== undefined && depth < startDepth) return false;
        if (endDepth !== undefined && depth > endDepth) return false;
        return true;
      });
    }

    // Sample if too many points
    if (data.length > 10000) {
      const step = Math.ceil(data.length / 10000);
      data = data.filter((_, idx) => idx % step === 0);
    }

    const depths = data.map(d => d.Depth);
    const curves: { [key: string]: (number | null)[] } = {};

    const curvesToInclude = curveNames || Object.keys(data[0] || {}).filter(k => k !== 'Depth');
    
    curvesToInclude.forEach(curveName => {
      curves[curveName] = data.map(d => d[curveName] ?? null);
    });

    return {
      depth: depths,
      curves,
      metadata: {
        startDepth: depths[0] || 0,
        endDepth: depths[depths.length - 1] || 0,
        pointCount: depths.length
      }
    };
  }
}
