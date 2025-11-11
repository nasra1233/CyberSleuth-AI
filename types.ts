export interface OriginIPResult {
  id: string;
  ipAddress: string;
  notes: string;
  confidence: 'High' | 'Medium' | 'Low';
  evidence: string;
  verificationSummary: string;
}

export interface ScanResult {
  id: string;
  reconNotes: string; // New field for reconnaissance findings
  path: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  description: string;
  vulnerability: string;
  payload: string;
  poc: {
      curl: string;
      steps: string[];
  };
  confidence: 'High' | 'Medium' | 'Low';
  executiveSummary: string;
  verification: {
    technicalAnalysis: string;
    logicalAnalysis: string;
  };
}

export type Feedback = 'good' | 'bad';