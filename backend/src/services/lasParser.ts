import { ParsedLASData } from '../types';

export class LASParser {
  parse(fileContent: string): ParsedLASData {
    const lines = fileContent.split('\n').map(line => line.trim());
    
    const result: ParsedLASData = {
      version: { vers: '', wrap: '' },
      well: {
        strt: 0,
        stop: 0,
        step: 0,
        null: -9999.0,
        well: '',
        field: '',
        loc: '',
        comp: '',
        date: ''
      },
      curves: [],
      data: []
    };

    let currentSection = '';
    let curveNames: string[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      // Skip empty lines and comments
      if (!line || line.startsWith('#')) continue;

      // Detect sections
      if (line.startsWith('~Version')) {
        currentSection = 'version';
        continue;
      } else if (line.startsWith('~Well')) {
        currentSection = 'well';
        continue;
      } else if (line.startsWith('~Curve')) {
        currentSection = 'curve';
        continue;
      } else if (line.startsWith('~Ascii') || line.startsWith('~A')) {
        currentSection = 'data';
        continue;
      }

      // Parse sections
      if (currentSection === 'version') {
        if (line.includes('VERS.')) {
          const match = line.match(/VERS\.\s+([0-9.]+)/);
          if (match) result.version.vers = match[1];
        } else if (line.includes('WRAP.')) {
          const match = line.match(/WRAP\.\s+(\w+)/);
          if (match) result.version.wrap = match[1];
        }
      } else if (currentSection === 'well') {
        const wellMatch = line.match(/^(\w+)\.\w*\s+([^:]+):\s*(.*)$/);
        if (wellMatch) {
          const [, key, value] = wellMatch;
          const cleanValue = value.trim();
          
          if (key === 'STRT') result.well.strt = parseFloat(cleanValue);
          else if (key === 'STOP') result.well.stop = parseFloat(cleanValue);
          else if (key === 'STEP') result.well.step = parseFloat(cleanValue);
          else if (key === 'NULL') result.well.null = parseFloat(cleanValue);
          else if (key === 'WELL') result.well.well = cleanValue;
          else if (key === 'FLD') result.well.field = cleanValue;
          else if (key === 'LOC') result.well.loc = cleanValue;
          else if (key === 'COMP') result.well.comp = cleanValue;
          else if (key === 'DATE') result.well.date = cleanValue;
        }
      } else if (currentSection === 'curve') {
        const curveMatch = line.match(/^(\S+)\s+\.(\S+)\s*:\s*(.*)$/);
        if (curveMatch) {
          const [, mnemonic, unit, description] = curveMatch;
          result.curves.push({
            mnemonic: mnemonic.trim(),
            unit: unit.trim(),
            description: description.trim()
          });
          curveNames.push(mnemonic.trim());
        }
      } else if (currentSection === 'data') {
        const values = line.split(/\s+/).filter(v => v);
        if (values.length === curveNames.length) {
          const dataPoint: any = {};
          curveNames.forEach((name, idx) => {
            const val = parseFloat(values[idx]);
            dataPoint[name] = (val === result.well.null) ? null : val;
          });
          result.data.push(dataPoint);
        }
      }
    }

    return result;
  }
}
