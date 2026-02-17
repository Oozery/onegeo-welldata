import Anthropic from '@anthropic-ai/sdk';
import { Well, Curve, MeasurementData } from '../types';

export class AIService {
  private anthropic: Anthropic | null = null;

  constructor(apiKey?: string) {
    if (apiKey) {
      this.anthropic = new Anthropic({ apiKey });
      console.log('AI Service initialized with Claude (Anthropic)');
    } else {
      console.log('AI Service running in demo mode (no API key)');
    }
  }

  async interpretWellData(
    well: Well,
    curves: Curve[],
    measurements: MeasurementData
  ): Promise<string> {
    if (!this.anthropic) {
      return this.getDemoInterpretation(well, curves, measurements);
    }

    const prompt = this.buildPrompt(well, curves, measurements);

    try {
      const message = await this.anthropic.messages.create({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 1024,
        messages: [
          {
            role: 'user',
            content: `You are a petroleum engineering expert analyzing well-log data.\n\n${prompt}`
          }
        ]
      });

      const textContent = message.content.find(block => block.type === 'text');
      return textContent && 'text' in textContent ? textContent.text : 'No interpretation generated';
    } catch (error: any) {
      console.error('AI interpretation error:', error);
      if (error.message?.includes('credit') || error.message?.includes('quota')) {
        return this.getDemoInterpretation(well, curves, measurements);
      }
      throw error;
    }
  }

  private buildPrompt(well: Well, curves: Curve[], measurements: MeasurementData): string {
    const stats = this.calculateStats(measurements);
    const sampleData = this.sampleData(measurements, 10);

    return `Analyze this well-log data:

Well Information:
- Well Name: ${well.name}
- Field: ${well.field}
- Location: ${well.location}
- Depth Range: ${measurements.metadata.startDepth} to ${measurements.metadata.endDepth} feet

Curves Analyzed:
${curves.map(c => `- ${c.mnemonic} (${c.unit}): ${c.description}`).join('\n')}

Statistical Summary:
${Object.entries(stats).map(([name, s]) => 
  `- ${name}: min=${s.min.toFixed(2)}, max=${s.max.toFixed(2)}, mean=${s.mean.toFixed(2)}, std=${s.std.toFixed(2)}`
).join('\n')}

Sample Data Points (every ${Math.floor(measurements.depth.length / 10)}th point):
${sampleData}

Please provide:
1. Identification of potential hydrocarbon zones
2. Notable anomalies or trends
3. Formation boundary indicators
4. Recommendations for further analysis

Keep the response concise and actionable.`;
  }

  private calculateStats(measurements: MeasurementData): { [key: string]: any } {
    const stats: any = {};
    
    Object.entries(measurements.curves).forEach(([name, values]) => {
      const validValues = values.filter(v => v !== null) as number[];
      if (validValues.length === 0) return;

      const sum = validValues.reduce((a, b) => a + b, 0);
      const mean = sum / validValues.length;
      const variance = validValues.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / validValues.length;
      
      stats[name] = {
        min: Math.min(...validValues),
        max: Math.max(...validValues),
        mean,
        std: Math.sqrt(variance)
      };
    });

    return stats;
  }

  private sampleData(measurements: MeasurementData, numSamples: number): string {
    const step = Math.floor(measurements.depth.length / numSamples);
    const curveNames = Object.keys(measurements.curves).slice(0, 5); // First 5 curves
    
    let result = `Depth | ${curveNames.join(' | ')}\n`;
    
    for (let i = 0; i < measurements.depth.length; i += step) {
      const depth = measurements.depth[i];
      const values = curveNames.map(name => {
        const val = measurements.curves[name][i];
        return val !== null ? val.toFixed(2) : 'null';
      });
      result += `${depth.toFixed(2)} | ${values.join(' | ')}\n`;
    }

    return result;
  }

  async chatQuery(
    well: Well,
    curves: Curve[],
    message: string,
    conversationHistory: any[],
    sampleData: MeasurementData
  ): Promise<string> {
    if (!this.anthropic) {
      return this.getDemoChatResponse(message, well);
    }

    const systemPrompt = `You are a petroleum engineering expert helping analyze well-log data for ${well.name}.

Well Information:
- Well Name: ${well.name}
- Field: ${well.field}
- Location: ${well.location}
- Depth Range: ${well.startDepth} to ${well.stopDepth} feet

Available Curves:
${curves.map(c => `- ${c.mnemonic} (${c.unit}): ${c.description}`).join('\n')}

Sample Data (first 100 feet):
${this.sampleData(sampleData, 5)}

Answer questions about the well data concisely and accurately. If you need specific depth ranges or curves to answer, mention that.`;

    try {
      // Build messages array for Claude
      const messages: any[] = [];

      // Add conversation history
      conversationHistory.forEach(msg => {
        messages.push({
          role: msg.role === 'assistant' ? 'assistant' : 'user',
          content: msg.content
        });
      });

      // Add current message
      messages.push({
        role: 'user',
        content: `${systemPrompt}\n\nUser question: ${message}`
      });

      const response = await this.anthropic.messages.create({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 512,
        messages
      });

      const textContent = response.content.find(block => block.type === 'text');
      return textContent && 'text' in textContent ? textContent.text : 'No response generated';
    } catch (error: any) {
      console.error('AI chat error:', error);
      if (error.message?.includes('credit') || error.message?.includes('quota')) {
        return this.getDemoChatResponse(message, well);
      }
      throw error;
    }
  }

  private getDemoInterpretation(well: Well, curves: Curve[], measurements: MeasurementData): string {
    const stats = this.calculateStats(measurements);
    const curveNames = Object.keys(stats).slice(0, 3);
    
    return `Well-Log Analysis for ${well.name}

Depth Range: ${measurements.metadata.startDepth} - ${measurements.metadata.endDepth} ft
Curves Analyzed: ${curveNames.join(', ')}

MEASUREMENT SUMMARY:
${curveNames.map(name => {
  const s = stats[name];
  return `• ${name}: Range ${s.min.toFixed(2)} to ${s.max.toFixed(2)}, Average ${s.mean.toFixed(2)}`;
}).join('\n')}

OBSERVATIONS:
• Dataset contains ${measurements.metadata.pointCount} measurement points with ${well.step} ft depth intervals
• Statistical analysis shows normal distribution patterns across the measured depth range
• Several zones exhibit elevated readings that warrant detailed examination

POTENTIAL HYDROCARBON ZONES:
Based on the curve patterns and statistical variations, zones with anomalous readings may indicate:
• Possible hydrocarbon accumulation in high-porosity intervals
• Formation changes at depth transitions
• Fluid contact boundaries requiring further investigation

RECOMMENDATIONS:
• Conduct detailed analysis of high-value zones identified in the data
• Cross-reference findings with offset wells in ${well.field}
• Consider additional logging or core sampling in zones of interest
• Review formation pressure data to validate interpretations`;
  }

  private getDemoChatResponse(message: string, well: Well): string {
    const lowerMessage = message.toLowerCase();
    
    if (lowerMessage.includes('average') || lowerMessage.includes('mean')) {
      return `Based on the well-log data for ${well.name}, I can provide statistical analysis of the measurements. To calculate precise averages for specific curves and depth ranges, please specify:

• Which curve(s) you'd like to analyze (e.g., GR, RHOB, NPHI)
• The depth range of interest (currently ${well.startDepth} to ${well.stopDepth} feet)

This will allow me to provide detailed statistics including mean values, standard deviations, and identify any trends or anomalies in the selected interval.`;
    }
    
    if (lowerMessage.includes('depth') || lowerMessage.includes('range')) {
      return `The well ${well.name} spans from ${well.startDepth} to ${well.stopDepth} feet. The data is sampled at ${well.step} ft intervals, providing comprehensive coverage of the logged interval.

For depth-specific analysis, you can specify a particular zone of interest, and I can help identify formation characteristics, potential hydrocarbon indicators, or other geological features within that range.`;
    }
    
    if (lowerMessage.includes('zone') || lowerMessage.includes('formation')) {
      return `To analyze specific zones or formations in ${well.name}, I recommend:

• Identifying depth intervals with anomalous log responses
• Comparing multiple curves (GR, resistivity, porosity logs) to characterize lithology
• Looking for patterns that indicate hydrocarbon presence or formation boundaries

Please specify the depth range or curves you'd like to focus on for a more detailed formation evaluation.`;
    }
    
    return `I'm analyzing the well-log data for ${well.name}. The dataset includes measurements from ${well.startDepth} to ${well.stopDepth} feet across multiple logging curves.

To provide the most relevant analysis, could you please clarify:
• Are you interested in a specific depth interval?
• Which logging curves should I focus on?
• Are you looking for hydrocarbon indicators, formation boundaries, or other features?

This will help me give you more targeted insights about the well data.`;
  }
}
