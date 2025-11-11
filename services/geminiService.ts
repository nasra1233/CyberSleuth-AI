import { GoogleGenAI, Type } from "@google/genai";
import { OriginIPResult, ScanResult } from '../types';
import { v4 as uuidv4 } from 'uuid';


// The Gemini API key is automatically provided by the execution environment.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
const proposerModel = "gemini-2.5-pro";
const validatorModel = "gemini-2.5-flash";
const skepticModel = "gemini-2.5-pro"; // Use a powerful model for the final critical review


const scanResultSchema = {
    type: Type.ARRAY,
    items: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: 'The relative endpoint path (e.g., /api/v1/users).' },
        method: { type: Type.STRING, enum: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'], description: 'The HTTP method for the endpoint.'},
        description: { type: Type.STRING, description: 'A brief description of what the endpoint does.' },
        vulnerability: { type: Type.STRING, description: 'The specific name of the most likely vulnerability (e.g., "SQL Injection").' },
        payload: { type: Type.STRING, description: 'A sample payload for testing. For POST/PUT, this is a JSON body. For GET, a parameter value.' },
        poc: {
          type: Type.OBJECT,
          properties: {
            curl: { type: Type.STRING, description: 'A basic curl command to demonstrate the POC.' },
            steps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'A list of manual, step-by-step instructions for a tester to follow.'
            }
          },
          required: ['curl', 'steps']
        }
      },
      required: ['path', 'method', 'description', 'vulnerability', 'payload', 'poc']
    }
  };


export const performComprehensiveScan = async (url: string, onProgress: (stage: string) => void, feedback?: { good: ScanResult[], bad: ScanResult[] }): Promise<ScanResult[]> => {
    // === STAGE 1: LIVE RECONNAISSANCE ===
    onProgress('Phase 1/4: Performing live reconnaissance...');
    const reconData: { headers: Record<string, string>; body: string; robots: string; error?: string } = { headers: {}, body: '', robots: '' };
    try {
        const response = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36' } });
        response.headers.forEach((value, key) => {
            reconData.headers[key] = value;
        });
        reconData.body = (await response.text()).substring(0, 4000); // Limit body size to avoid excessive token usage

        const robotsUrl = new URL('/robots.txt', url);
        const robotsResponse = await fetch(robotsUrl.href);
        if (robotsResponse.ok) {
            reconData.robots = (await robotsResponse.text()).substring(0, 1000);
        }
    } catch (e: any) {
        console.warn("Reconnaissance failed (likely CORS):", e);
        reconData.error = "Warning: Live reconnaissance was blocked by the target's security policy (CORS). The following analysis is based on AI inference, which may be less accurate.";
    }

    // === STAGE 2: RECONNAISSANCE ANALYSIS AI ===
    onProgress('Phase 2/4: Analyzing reconnaissance data...');
    let reconPrompt: string;
    let reconNotes: string;

    if (reconData.error) {
        reconNotes = reconData.error; // This will be the initial message to the user.
        reconPrompt = `
          Live reconnaissance for the target URL "${url}" failed, likely due to a browser security policy (CORS). No live data is available.
          Based on your internal knowledge and training data about this domain and common web patterns, please hypothesize the most likely technology stack and list up to 5 potential API endpoints or attack surfaces.
          Your goal is to provide a starting point for a deeper vulnerability scan despite the lack of live data. Focus on common conventions for this type of site if known.
          Return a single, raw JSON object:
          {
            "techStack": ["e.g., React", "e.g., Nginx", "e.g., WordPress"],
            "endpoints": ["e.g., /api/v1/users", "e.g., /graphql"],
            "summary": "A one-sentence summary of your hypothesized findings based on inference."
          }
        `;
    } else {
        reconPrompt = `
          Based on the following live reconnaissance data from ${url}, identify the most probable technologies in use and list up to 5 potential API endpoints or attack surfaces.
          **Response Headers:**
          \`\`\`json
          ${JSON.stringify(reconData.headers, null, 2)}
          \`\`\`
          **Initial HTML Body (first 4000 chars):**
          \`\`\`html
          ${reconData.body}
          \`\`\`
          **robots.txt:**
          \`\`\`
          ${reconData.robots || 'Not found.'}
          \`\`\`
          Your goal is to provide a starting point for a deeper vulnerability scan. Focus on clues like "wp-json", "/api/v2", "graphql", etc.
          Return a single, raw JSON object:
          {
            "techStack": ["e.g., React", "e.g., Nginx", "e.g., WordPress"],
            "endpoints": ["e.g., /api/v1/users", "e.g., /graphql"],
            "summary": "A one-sentence summary of the reconnaissance findings."
          }
        `;
    }
    
    const reconResponse = await ai.models.generateContent({ model: proposerModel, contents: reconPrompt });
    const reconJsonMatch = reconResponse.text?.trim().match(/\{[\s\S]*\}/);
    if (!reconJsonMatch) throw new Error("Recon AI returned an invalid or empty response.");
    const reconResult = JSON.parse(reconJsonMatch[0]);

    if (reconData.error) {
        reconNotes += `\nAI Inference: ${reconResult.summary}`;
    } else {
        reconNotes = reconResult.summary;
    }


    if (!reconResult.endpoints || reconResult.endpoints.length === 0) {
        onProgress('Scan Complete');
        return []; // No endpoints to scan
    }
    
    // === LAYER 3: PROPOSER ===
    onProgress('Phase 3/4: Proposing vulnerabilities based on recon data...');
    const proposerPrompt = `
      As a world-class penetration tester, your goal is to find critical vulnerabilities for the website at base URL: "${url}".
      A preliminary reconnaissance scan suggests the following:
      - **Technology Stack:** ${reconResult.techStack.join(', ')}
      - **Probable Endpoints:** ${reconResult.endpoints.join(', ')}
      
      Based *only* on these probable endpoints and technologies, identify up to 3 of the most likely vulnerabilities.
      ${feedback ? `
      **Feedback from previous scan on this target:**
      - User marked these as GOOD findings (emulate these patterns): ${JSON.stringify(feedback.good.map(f => f.vulnerability))}
      - User marked these as BAD findings (avoid these patterns): ${JSON.stringify(feedback.bad.map(f => f.vulnerability))}
      Incorporate this feedback to refine your current analysis.
      ` : ''}
      Return your findings as a raw JSON array adhering to the provided schema. Do not include any text outside the JSON.
    `;
    
    const proposerResponse = await ai.models.generateContent({
      model: proposerModel,
      contents: proposerPrompt,
      config: { responseMimeType: "application/json", responseSchema: scanResultSchema },
    });
    
    const proposedFindings: Omit<ScanResult, 'id' | 'confidence' | 'executiveSummary' | 'verification' | 'reconNotes'>[] = JSON.parse(proposerResponse.text?.trim() || '[]');

    if (proposedFindings.length === 0) {
        onProgress('Scan Complete');
        return [];
    }
    
    const results: ScanResult[] = [];

    for (const finding of proposedFindings) {
        try {
            // === LAYER 4: VALIDATOR & SKEPTIC (Combined for efficiency) ===
            onProgress(`Phase 4/4: Verifying and hardening POC for ${finding.path}...`);
            const verifierPrompt = `
            You are a two-part AI agent acting as a Technical Analyst and a Skeptical Researcher.
            **Base URL:** ${url}
            **Proposed Finding:**
            \`\`\`json
            ${JSON.stringify(finding, null, 2)}
            \`\`\`
            **PART 1: Technical Validation**
            1.  **Correct Syntax & Add Flags:** Fix any syntax errors in the \`curl\` command. It MUST include the \`-L\` flag to follow redirects.
            2.  **Harden Headers:** Make the command realistic. It MUST include a standard User-Agent, Accept, and Accept-Language header. If it's a POST/PUT with JSON, it MUST also include \`-H 'Content-Type: application/json'\`.
            
            **PART 2: Skeptical Review**
            1.  **Assess Exploit Logic:** Does this vulnerability make sense for this endpoint? Does the payload seem effective?
            2.  **Determine Confidence:** Assign a confidence score: 'High', 'Medium', or 'Low'.
            3.  **Write Executive Summary:** Provide a concise, one-sentence summary of the risk.
            4.  **Provide Logical Analysis:** Explain your reasoning. Crucially, include a note on what a successful response should look like (e.g., "A successful exploit will return a 200 OK with user data") versus an unsuccessful one (e.g., "A 404 Not Found or a 403 Forbidden indicates the endpoint does not exist or is protected").
            
            Return a single, raw JSON object:
            {
              "validatedCurl": "The hardened, corrected, and complete curl command.",
              "technicalAnalysis": "A brief summary of the corrections made (e.g., 'Added -L flag and standard browser headers').",
              "confidence": "'High', 'Medium', or 'Low'",
              "executiveSummary": "A one-sentence summary of the finding.",
              "logicalAnalysis": "Your detailed reasoning about the finding's plausibility and expected outcomes."
            }
            Do not include any other text.
            `;
            const verifierResponse = await ai.models.generateContent({ model: skepticModel, contents: verifierPrompt });
            const verifierJsonMatch = verifierResponse.text?.trim().match(/\{[\s\S]*\}/);
            if (!verifierJsonMatch) continue;
            const verificationResult = JSON.parse(verifierJsonMatch[0]);

            results.push({
                id: uuidv4(),
                reconNotes: reconNotes,
                ...finding,
                poc: {
                    ...finding.poc,
                    curl: verificationResult.validatedCurl,
                },
                confidence: verificationResult.confidence,
                executiveSummary: verificationResult.executiveSummary,
                verification: {
                    technicalAnalysis: verificationResult.technicalAnalysis,
                    logicalAnalysis: verificationResult.logicalAnalysis,
                }
            });

        } catch (innerError) {
            console.error(`Failed to process finding for ${finding.path}:`, innerError);
        }
    }
    onProgress('Scan Complete');
    return results;
  };

export const findOriginIP = async (domain: string, onProgress: (stage: string) => void, feedback?: { good: OriginIPResult[], bad: OriginIPResult[] }): Promise<OriginIPResult> => {
    onProgress('Phase 1/4: Performing live reconnaissance...');
    const headers: Record<string, string> = {};
    try {
        const response = await fetch(`https://${domain}`, { method: 'HEAD' }); // HEAD request is faster and cheaper
        response.headers.forEach((value, key) => {
            headers[key] = value;
        });
    } catch (e) {
        console.warn(`Reconnaissance for ${domain} failed (likely CORS). Proceeding without headers.`);
    }
    
    onProgress('Phase 2/4: Proposing potential origin IP...');
    const proposalPrompt = `
      As a cybersecurity researcher, find the original IP address for the domain: ${domain}. Bypass CDNs like Cloudflare by checking historical DNS, security databases (Censys, Shodan), and misconfigured records (MX, subdomains).
      **Live Reconnaissance Data:**
      The following HTTP headers were observed from a HEAD request:
      \`\`\`json
      ${JSON.stringify(headers, null, 2)}
      \`\`\`
      Use these headers (e.g., 'server', 'cf-ray', 'x-cache') as primary clues to confirm if a CDN is in use before starting your search. If headers are empty, the request failed; proceed based on your general knowledge.
      ${feedback ? `**Feedback from previous search on this target:** User has indicated previous results were not accurate. Broaden your search techniques.` : ''}
      Return your findings as a JSON object: {"ipAddress": "The most likely origin IP or 'Not Found'.", "notes": "How the IP was found, referencing the headers if relevant."}
      Return ONLY the raw JSON.
    `;
    const proposalResponse = await ai.models.generateContent({ model: proposerModel, contents: proposalPrompt, config: { tools: [{googleSearch: {}}]}});
    const proposalJsonMatch = proposalResponse.text?.trim().match(/\{[\s\S]*\}/);
    if (!proposalJsonMatch) throw new Error("AI proposer returned an invalid or empty response.");
    const proposal = JSON.parse(proposalJsonMatch[0]);

    if (proposal.ipAddress === 'Not Found') return { ...proposal, id: uuidv4(), confidence: 'High', evidence: 'N/A', verificationSummary: 'Initial search concluded that an origin IP could not be reliably determined.' };

    onProgress('Phase 3/4: Finding corroborating evidence...');
    const evidencePrompt = `
      As a Data Analyst, find corroborating evidence for the claim that "${proposal.ipAddress}" is the origin for "${domain}".
      Search for SSL Certificates for the IP that list the domain, historical DNS records linking them, or threat intelligence reports.
      Return a single, raw JSON object: {"evidence": "A summary of the evidence found, or 'No direct evidence found'."}
    `;
    const evidenceResponse = await ai.models.generateContent({ model: validatorModel, contents: evidencePrompt, config: { tools: [{googleSearch: {}}]}});
    const evidenceJsonMatch = evidenceResponse.text?.trim().match(/\{[\s\S]*\}/);
    if (!evidenceJsonMatch) throw new Error("AI evidence collector returned an invalid or empty response.");
    const { evidence } = JSON.parse(evidenceJsonMatch[0]);

    onProgress('Phase 4/4: Final verification and confidence scoring...');
    const verifierPrompt = `
      As a senior analyst, review this IP finding and assign a final confidence score.
      - Domain: "${domain}"
      - Proposed IP: "${proposal.ipAddress}"
      - Discovery Method: "${proposal.notes}"
      - Evidence: "${evidence}"
      
      Tasks:
      1.  Assess overall confidence ('High', 'Medium', 'Low') based on the strength of the method and evidence.
      2.  Write a final verification summary.
      
      Return a single, raw JSON object: {"confidence": "'High'/'Medium'/'Low'", "verificationSummary": "Your final analysis."}
    `;
    const verifierResponse = await ai.models.generateContent({ model: skepticModel, contents: verifierPrompt });
    const verifierJsonMatch = verifierResponse.text?.trim().match(/\{[\s\S]*\}/);
    if (!verifierJsonMatch) throw new Error("AI verifier returned an invalid or empty response.");
    const { confidence, verificationSummary } = JSON.parse(verifierJsonMatch[0]);
    
    onProgress('Search Complete');
    return { ...proposal, id: uuidv4(), confidence, evidence, verificationSummary };
};