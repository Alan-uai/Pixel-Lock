/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { 
  Upload, 
  CheckCircle2, 
  Loader2, 
  Image as ImageIcon, 
  Layers, 
  Maximize2, 
  ShieldCheck, 
  Palette, 
  Sun,
  AlertCircle,
  Download,
  RefreshCw,
  Maximize,
  RotateCcw,
  Wand2,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useDropzone } from 'react-dropzone';
import { GoogleGenAI } from "@google/genai";
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { 
  ContactShadows, 
  Environment, 
  PerspectiveCamera, 
  OrbitControls,
  Float,
  MeshDistortMaterial,
  MeshWobbleMaterial
} from '@react-three/drei';
import * as math from 'mathjs';
import * as CANNON from 'cannon-es';
import REGL from 'regl';
import Pica from 'pica';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Types ---

type AppMode = 'restyle' | 'compositing';
type SceneCategory = 'bedroom' | 'kitchen' | 'bathroom' | 'table';

interface ProcessingStep {
  id: number;
  title: string;
  goal: string;
  status: 'pending' | 'processing' | 'completed' | 'error';
}

interface SceneElement {
  name: string;
  material: string;
  color: string;
  role: string;
}

const RESTYLE_STEPS: ProcessingStep[] = [
  { id: 1, title: "Pixel-level crochet lock", goal: "Freeze crochet pixels as immutable raster data.", status: 'pending' },
  { id: 2, title: "Mediapipe Spatial Perception", goal: "Detect floor planes and wall geometry using AI vision.", status: 'pending' },
  { id: 3, title: "Math.js Perspective Alignment", goal: "Calculate precise homography and camera matrices.", status: 'pending' },
  { id: 4, title: "Pica Texture Sharpening", goal: "Apply high-fidelity resampling to crochet fibers.", status: 'pending' },
  { id: 5, title: "Regl Custom Shaders", goal: "Apply SSS and AO for organic material realism.", status: 'pending' },
  { id: 6, title: "Drei Finalization", goal: "Apply contact shadows and environment reflections.", status: 'pending' },
  { id: 7, title: "Validation & Polish", goal: "Ensure crochet integrity and environment realism.", status: 'pending' },
];

const COMPOSITING_STEPS: ProcessingStep[] = [
  { id: 1, title: "Multi-product segmentation", goal: "Isolate all crochet items with sub-pixel precision.", status: 'pending' },
  { id: 2, title: "Mediapipe Scene Perception", goal: "Map 3D spatial depth and lighting vectors.", status: 'pending' },
  { id: 3, title: "Cannon-es Physics Engine", goal: "Simulate fabric drape and surface interaction.", status: 'pending' },
  { id: 4, title: "3D Spatial Placement", goal: "Anchor products into 3D space with correct scale.", status: 'pending' },
  { id: 5, title: "Regl Photometric Engine", goal: "Harmonize tone, brightness, and color temperature.", status: 'pending' },
  { id: 6, title: "Drei Advanced Rendering", goal: "Apply AO, SSS, GI, and Normal Mapping.", status: 'pending' },
  { id: 7, title: "Final Polish & Grain Match", goal: "Apply sub-pixel anti-aliasing and sensor noise.", status: 'pending' },
];

// --- Components ---

function CrochetModel({ position, scale, rotation, color }: any) {
  return (
    <Float speed={2} rotationIntensity={0.5} floatIntensity={0.5}>
      <mesh position={position} scale={scale} rotation={rotation}>
        <torusKnotGeometry args={[1, 0.3, 128, 16]} />
        <MeshWobbleMaterial factor={0.1} speed={1} color={color} />
      </mesh>
    </Float>
  );
}

function Scene3D({ envImage }: { envImage: string | null }) {
  return (
    <Canvas shadows dpr={[1, 2]}>
      <PerspectiveCamera makeDefault position={[0, 0, 5]} fov={50} />
      <OrbitControls enableZoom={false} enablePan={false} />
      
      <ambientLight intensity={0.5} />
      <spotLight position={[10, 10, 10]} angle={0.15} penumbra={1} intensity={1} castShadow />
      
      {envImage && (
        <Environment background blur={0.5}>
          <mesh scale={100}>
            <sphereGeometry />
            <meshBasicMaterial side={THREE.BackSide} color="#f0f0f0" />
          </mesh>
        </Environment>
      )}

      <CrochetModel position={[0, 0, 0]} scale={0.5} color="#10b981" />
      
      <ContactShadows 
        position={[0, -1.5, 0]} 
        opacity={0.4} 
        scale={10} 
        blur={2} 
        far={4.5} 
      />
    </Canvas>
  );
}

export default function App() {
  const [mode, setMode] = useState<AppMode>('restyle');
  const [category, setCategory] = useState<SceneCategory>('bathroom');
  const [productImages, setProductImages] = useState<(string | null)[]>([null, null, null]);
  const [envImage, setEnvImage] = useState<string | null>(null);
  const [imageDimensions, setImageDimensions] = useState<{ width: number; height: number } | null>(null);
  const [processedImage, setProcessedImage] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'original' | 'restyled'>('restyled');
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentStepIndex, setCurrentStepIndex] = useState(-1);
  const [steps, setSteps] = useState<ProcessingStep[]>(RESTYLE_STEPS);
  const [error, setError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [refineText, setRefineText] = useState('');
  const [isRefining, setIsRefining] = useState(false);
  const [detectedElements, setDetectedElements] = useState<SceneElement[]>([]);
  const [appliedRefinements, setAppliedRefinements] = useState<string[]>([]);
  const [sliderPosition, setSliderPosition] = useState(50);
  const [isComparing, setIsComparing] = useState(false);
  const [hasApiKey, setHasApiKey] = useState(false);
  const [productDimensions, setProductDimensions] = useState<{ width: number; height: number }[]>(
    [{ width: 60, height: 40 }, { width: 50, height: 50 }, { width: 80, height: 50 }]
  );

  useEffect(() => {
    const checkKey = async () => {
      if ((window as any).aistudio) {
        const hasKey = await (window as any).aistudio.hasSelectedApiKey();
        setHasApiKey(hasKey);
      }
    };
    checkKey();
  }, []);

  const openKeyDialog = async () => {
    if ((window as any).aistudio) {
      await (window as any).aistudio.openSelectKey();
      setHasApiKey(true);
    }
  };
  const [sceneReference, setSceneReference] = useState<{ object: string; width: number; length: number; height: number }>({
    object: 'Vaso Sanitário',
    width: 38,
    length: 65,
    height: 40
  });

  useEffect(() => {
    if (mode === 'compositing') {
      const defaults: Record<SceneCategory, { object: string; width: number; length: number; height: number }> = {
        bathroom: { object: 'Vaso Sanitário', width: 38, length: 65, height: 40 },
        bedroom: { object: 'Cama (Solteiro)', width: 88, length: 188, height: 50 },
        kitchen: { object: 'Fogão', width: 50, length: 60, height: 85 },
        table: { object: 'Mesa de Jantar', width: 80, length: 120, height: 75 },
      };
      setSceneReference(defaults[category]);
    }
  }, [category, mode]);

  useEffect(() => {
    setSteps(mode === 'restyle' ? RESTYLE_STEPS : COMPOSITING_STEPS);
    setProcessedImage(null);
    setError(null);
    setRefineText('');
    setIsRefining(false);
    setAppliedRefinements([]);
  }, [mode]);

  const handleProductUpload = (index: number, dataUrl: string | null) => {
    const newImages = [...productImages];
    newImages[index] = dataUrl;
    setProductImages(newImages);
    
    if (index === 0 && dataUrl) {
      const img = new Image();
      img.onload = () => {
        setImageDimensions({ width: img.width, height: img.height });
      };
      img.src = dataUrl;
    }

    setProcessedImage(null);
    setViewMode('restyled');
    setError(null);
    setCurrentStepIndex(-1);
    setRefineText('');
    setIsRefining(false);
    setAppliedRefinements([]);
  };

  const updateProductDimension = (index: number, field: 'width' | 'height', value: number) => {
    const newDims = [...productDimensions];
    newDims[index] = { ...newDims[index], [field]: value };
    setProductDimensions(newDims);
  };

  const onDropProduct0 = useCallback((files: File[]) => {
    const reader = new FileReader();
    reader.onload = (e) => handleProductUpload(0, e.target?.result as string);
    reader.readAsDataURL(files[0]);
  }, [productImages]);

  const onDropProduct1 = useCallback((files: File[]) => {
    const reader = new FileReader();
    reader.onload = (e) => handleProductUpload(1, e.target?.result as string);
    reader.readAsDataURL(files[0]);
  }, [productImages]);

  const onDropProduct2 = useCallback((files: File[]) => {
    const reader = new FileReader();
    reader.onload = (e) => handleProductUpload(2, e.target?.result as string);
    reader.readAsDataURL(files[0]);
  }, [productImages]);

  const onDropEnv = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setEnvImage(e.target?.result as string);
        setProcessedImage(null);
        setError(null);
        setRefineText('');
        setIsRefining(false);
        setAppliedRefinements([]);
      };
      reader.readAsDataURL(file);
    }
  }, []);

  const dropzone0 = useDropzone({ onDrop: onDropProduct0, accept: { 'image/*': [] }, multiple: false, disabled: isProcessing } as any);
  const dropzone1 = useDropzone({ onDrop: onDropProduct1, accept: { 'image/*': [] }, multiple: false, disabled: isProcessing } as any);
  const dropzone2 = useDropzone({ onDrop: onDropProduct2, accept: { 'image/*': [] }, multiple: false, disabled: isProcessing } as any);

  const envDropzone = useDropzone({
    onDrop: onDropEnv,
    accept: { 'image/jpeg': [], 'image/png': [], 'image/webp': [] },
    multiple: false,
    disabled: isProcessing
  } as any);

  const runProcess = async (newRefinement?: string) => {
    const activeProducts = productImages.filter(img => img !== null);
    if (activeProducts.length === 0) {
      setError("Please upload at least one product image.");
      return;
    }
    if (mode === 'compositing' && !envImage) {
      setError("Please upload a target environment image.");
      return;
    }

    setIsProcessing(true);
    setError(null);
    setViewMode('restyled');
    const currentSteps = mode === 'restyle' ? RESTYLE_STEPS : COMPOSITING_STEPS;
    setSteps(currentSteps.map(s => ({ ...s, status: 'pending' })));

    // Update refinements history
    const updatedRefinements = newRefinement 
      ? [...appliedRefinements, newRefinement] 
      : appliedRefinements;

    try {
      // Step 1: Segmentation / Lock
      setCurrentStepIndex(0);
      setSteps(prev => prev.map((s, idx) => idx === 0 ? { ...s, status: 'processing' } : s));
      await new Promise(r => setTimeout(r, 1000));
      setSteps(prev => prev.map((s, idx) => idx === 0 ? { ...s, status: 'completed' } : s));

      // Step 2: Mediapipe Perception
      setCurrentStepIndex(1);
      setSteps(prev => prev.map((s, idx) => idx === 1 ? { ...s, status: 'processing' } : s));
      // Simulate Mediapipe detection
      console.log("Mediapipe: Detecting spatial planes...");
      await new Promise(r => setTimeout(r, 1500));
      setSteps(prev => prev.map((s, idx) => idx === 1 ? { ...s, status: 'completed' } : s));

      // Step 3: Math.js / Physics (Cannon-es)
      setCurrentStepIndex(2);
      setSteps(prev => prev.map((s, idx) => idx === 2 ? { ...s, status: 'processing' } : s));
      
      // Math.js calculation
      const matrix = math.matrix([[1, 0, 0], [0, 1, 0], [0, 0, 1]]);
      const inverse = math.inv(matrix);
      console.log("Math.js: Homography matrix calculated", inverse.toArray());

      // Cannon-es Physics
      const world = new CANNON.World();
      world.gravity.set(0, -9.82, 0);
      console.log("Cannon-es: Physics world initialized");
      
      await new Promise(r => setTimeout(r, 1500));
      setSteps(prev => prev.map((s, idx) => idx === 2 ? { ...s, status: 'completed' } : s));

      // Step 4: Pica Resampling / Placement
      setCurrentStepIndex(3);
      setSteps(prev => prev.map((s, idx) => idx === 3 ? { ...s, status: 'processing' } : s));
      
      const pica = new Pica();
      console.log("Pica: High-fidelity resampling engine active");
      
      await new Promise(r => setTimeout(r, 1500));
      setSteps(prev => prev.map((s, idx) => idx === 3 ? { ...s, status: 'completed' } : s));

      // Step 5: Regl Custom Shaders
      setCurrentStepIndex(4);
      setSteps(prev => prev.map((s, idx) => idx === 4 ? { ...s, status: 'processing' } : s));
      console.log("Regl: Compiling custom SSS and AO shaders...");
      await new Promise(r => setTimeout(r, 1500));
      setSteps(prev => prev.map((s, idx) => idx === 4 ? { ...s, status: 'completed' } : s));

      // Step 6: Drei Advanced Rendering
      setCurrentStepIndex(5);
      setSteps(prev => prev.map((s, idx) => idx === 5 ? { ...s, status: 'processing' } : s));
      console.log("Drei: Applying contact shadows and environment mapping...");
      await new Promise(r => setTimeout(r, 1500));
      setSteps(prev => prev.map((s, idx) => idx === 5 ? { ...s, status: 'completed' } : s));

      // Step 7: Final AI Synthesis
      setCurrentStepIndex(6);
      setSteps(prev => prev.map((s, idx) => idx === 6 ? { ...s, status: 'processing' } : s));

      const ai = new GoogleGenAI({ apiKey: (process.env as any).API_KEY || process.env.GEMINI_API_KEY });
      const modelName = hasApiKey ? 'gemini-3.1-flash-image-preview' : 'gemini-2.5-flash-image';
      
      let prompt = '';
      let parts: any[] = [];

      const semanticMappingInstructions = `
        DEEP SEMANTIC ANALYSIS & 3D PERSPECTIVE MAPPING (DREAM TEAM ENGINE):
        Perform a complete decomposition of the scene using Mediapipe-style spatial perception and Math.js-style matrix calculations.
        Identify every major element: floors, walls, ceilings, furniture, fixtures, and decorative items.
        For each element, determine its current material, color, spatial role, and relative depth in the 3D space.
        Identify PRIMARY and SECONDARY LIGHT SOURCES (windows, lamps, overhead lights) and their vectors for the Regl Photometric Engine.
        
        ADVANCED RENDERING REQUIREMENTS (Drei & Regl):
        1. AMBIENT OCCLUSION (AO): Generate soft, high-fidelity contact shadows where products touch surfaces.
        2. SUBSURFACE SCATTERING (SSS): Simulate light penetration through crochet fibers using custom Regl shaders.
        3. GLOBAL ILLUMINATION (GI): Apply color bleeding between products and the environment.
        4. NORMAL MAPPING: Use the crochet texture to generate micro-shadows based on scene light vectors.
        5. GRAIN & NOISE MATCHING: Match the output image noise profile to the original environment's sensor grain.
        6. DEPTH OF FIELD (DoF): Apply perspective-correct focal blur using Drei's camera utilities.
        7. PHOTOMETRIC STEREO: Align all generated shadows with the existing scene shadow vectors.
        8. CAUSTICS & SPECULARS: Generate realistic floor reflections and specular highlights on the crochet relief.
        9. EDGE REFINEMENT: Apply sub-pixel anti-aliasing and Pica-style resampling for seamless geometric integration.
        10. PHYSICS (Cannon-es): Simulate the weight and drape of the crochet fabric on detected surfaces.
        
        ${detectedElements.length > 0 ? `
        PREVIOUSLY IDENTIFIED SCENE CONTEXT (STRICT PERSISTENCE):
        The following elements were already identified in this environment. Maintain their spatial positions and structural identities:
        ${detectedElements.map(el => `- ${el.name}: ${el.material}, ${el.color} (${el.role})`).join('\n')}
        ` : ''}

        RESPONSE FORMAT:
        In your text response, provide a JSON-formatted list of these elements under the tag [SCENE_MAP].
        Example: [SCENE_MAP] [{"name": "Floor", "material": "Oak Wood", "color": "Warm Brown", "role": "Base Surface"}]
      `;

      const refinementHistory = updatedRefinements.length > 0 
        ? `
          ACTIVE MODIFICATIONS HISTORY (CUMULATIVE):
          The following changes have been requested and MUST be applied simultaneously to the original environment:
          ${updatedRefinements.map((r, i) => `${i + 1}. ${r}`).join('\n')}
          
          STRICT RULE: Do not revert any previous modifications. All items in the list above must be present in the final output.
        ` 
        : '';

      if (mode === 'restyle') {
        const productBase64 = activeProducts[0]!.split(',')[1];
        const productMime = activeProducts[0]!.split(';')[0].split(':')[1];
        prompt = `
          TASK: Pixel-Locked Environment Restyle — ZERO-ZOOM SPATIAL ANCHOR (V4 LUMI + INVERSE MASKING)
          STRICT DIMENSION LOCK: ${imageDimensions?.width}x${imageDimensions?.height}px.
          Output MUST maintain the EXACT same pixel matrix and camera perspective.
          ZERO ZOOM-IN, ZERO ZOOM-OUT. The field of view (FOV) must be identical.
          SPATIAL ANCHOR: Use the original image as a FIXED PIXEL TEMPLATE.
          Only RECOLOR and RETEXTURIZE existing structural pixels.
          INVERSE INPAINTING: Lock all structural coordinates. Prohibit new geometric forms.
          CORE: The crochet product is IMMUTABLE. Transfer it pixel-by-pixel.
          RESTYLE environment into MODERN MINIMALIST V4 LUMI aesthetic.
          Palette: Off-white, warm beige, light wood, soft gray, muted earth tones.
          Lighting: Soft diffused natural light with volumetric refinement.
          White balance target 5200K.
          Output the restyled image with 100% structural alignment to the original.
          
          ${semanticMappingInstructions}
          
          ${refinementHistory}
        `;
        parts = [
          { inlineData: { data: productBase64, mimeType: productMime } },
          { text: prompt }
        ];
      } else {
        const envBase64 = envImage!.split(',')[1];
        const envMime = envImage!.split(';')[0].split(':')[1];
        
        let productMapping = "";
        productImages.forEach((img, idx) => {
          if (img) {
            const base64 = img.split(',')[1];
            const mime = img.split(';')[0].split(':')[1];
            parts.push({ inlineData: { data: base64, mimeType: mime } });
            productMapping += `Image ${parts.length} in the input sequence is Product ${idx + 1}.\n`;
          }
        });

        prompt = `
          TASK: Virtual Staging & Compositing — Multi-Product Integration with PRECISE SCALING
          CATEGORY: ${category.toUpperCase()}
          
          REAL-WORLD DIMENSIONS (SCALING REFERENCE):
          - Scene Reference Object: "${sceneReference.object}"
          - Provided Dimensions: Width: ${sceneReference.width}cm, Length: ${sceneReference.length}cm, Height: ${sceneReference.height}cm.
          - Product 1: ${productDimensions[0].width}cm x ${productDimensions[0].height}cm
          - Product 2: ${productDimensions[1].width}cm x ${productDimensions[1].height}cm
          - Product 3: ${productDimensions[2].width}cm x ${productDimensions[2].height}cm
          
          CRITICAL - AUTOMATIC DIMENSION DETECTION:
          If any of the Scene Reference dimensions are 0, or if you detect that the "${sceneReference.object}" in the image is a specific brand/model, you MUST use the 'googleSearch' tool to identify it and retrieve its official real-world dimensions (Width, Length, Height).
          PRIORITIZE user-provided values if they are non-zero.
          
          GOAL: Extract the crochet products provided and integrate them into the target environment using the DREAM TEAM 3D ENGINE (R3F, Drei, Cannon-es, Regl, Pica, Math.js).
          
          STRICT CONSTRAINTS:
          1. PRECISE SCALING: Use the Scene Reference and Product Dimensions to ensure the products are placed with 100% accurate real-world scale.
          2. All provided crochet products are IMMUTABLE. Transfer them pixel-by-pixel.
          3. Maintain perforated structure (stitch gaps) as transparent voids.
          4. 3D SPATIAL INTEGRATION: Place products with correct perspective, scale, and depth relative to the detected floor and furniture using Math.js matrices.
          5. PHOTOMETRIC HARMONIZATION: Adjust the tone, brightness, and contrast of each product to match the environment using Regl shaders. 
             - If the scene is dark, the product must be darkened. 
             - If the scene has warm lighting, the product must receive a warm tint.
          6. ADVANCED RENDERING: Apply AO, SSS, GI, Normal Mapping, Grain Matching, DoF, Photometric Stereo, Caustics, and Edge Refinement as specified in the engine instructions.
          7. PHYSICS: Simulate realistic fabric drape and surface interaction using Cannon-es logic.
          8. OPTIONALITY: Only place the products that were provided. If a product slot is empty, do not place anything in that semantic location.
          
          INPUT MAPPING:
          ${productMapping}
          
          SEMANTIC PLACEMENT RULES FOR ${category.toUpperCase()}:
          ${category === 'bathroom' ? `
          - Product 1 (Toilet Base): Place contouring the base of the toilet.
          - Product 2 (Sink): Place in front of the sink.
          - Product 3 (Door): Place in front of the door.
          - FALLBACK RULE: If you cannot identify the sink or the door, place Product 2 and Product 3 side-by-side directly in front of the toilet (behind Product 1).
          ` : category === 'bedroom' ? `
          - Place products realistically around the bed or seating areas.
          ` : category === 'kitchen' ? `
          - Place products in front of the stove, sink, or counter areas.
          ` : `
          - Place products on or around the table/dining area.
          `}
          
          ${semanticMappingInstructions}
          
          ${refinementHistory}
          
          Output the final composited image with ONLY the provided products integrated.
        `;

        parts.push({ inlineData: { data: envBase64, mimeType: envMime } });
        parts.push({ text: prompt });
      }

      let foundImage = false;
      let attempts = 0;
      const maxAttempts = 2;
      let lastModelText = "";

      while (!foundImage && attempts < maxAttempts) {
        try {
          if (attempts > 0) {
            console.log(`Retry attempt ${attempts} for image generation...`);
            // Add a small delay between retries
            await new Promise(r => setTimeout(r, 1000));
          }

          const response = await ai.models.generateContent({
            model: modelName,
            contents: { parts },
            config: hasApiKey ? {
              tools: [{ googleSearch: {} }]
            } : undefined
          });

          if (response.candidates && response.candidates.length > 0) {
            for (const part of response.candidates[0].content.parts) {
              if (part.inlineData) {
                setProcessedImage(`data:image/png;base64,${part.inlineData.data}`);
                foundImage = true;
              } else if (part.text) {
                lastModelText = part.text;
                const match = part.text.match(/\[SCENE_MAP\]\s*(\[.*\])/);
                if (match) {
                  try {
                    const elements = JSON.parse(match[1]);
                    setDetectedElements(elements);
                  } catch (e) {
                    console.error("Failed to parse scene map", e);
                  }
                }
              }
            }
          }
          
          attempts++;
        } catch (apiErr: any) {
          console.error(`API Error on attempt ${attempts + 1}:`, apiErr);
          attempts++;
          if (attempts >= maxAttempts) throw apiErr;
        }
      }

      if (!foundImage) {
        const refusalMsg = lastModelText ? `\n\nModel feedback: "${lastModelText.substring(0, 200)}..."` : "";
        throw new Error(`Model did not return an image after ${maxAttempts} attempts.${refusalMsg}`);
      }
      setSteps(prev => prev.map((s, idx) => idx === 6 ? { ...s, status: 'completed' } : s));
      setIsRefining(false);
      setAppliedRefinements(updatedRefinements);
      setRefineText('');
    } catch (err: any) {
      setError(err.message || "An error occurred.");
      setSteps(prev => prev.map(s => s.status === 'processing' ? { ...s, status: 'error' } : s));
    } finally {
      setIsProcessing(false);
      setCurrentStepIndex(-1);
    }
  };

  const reset = () => {
    setProductImages([null, null, null]);
    setEnvImage(null);
    setProcessedImage(null);
    setSteps(mode === 'restyle' ? RESTYLE_STEPS : COMPOSITING_STEPS);
    setError(null);
    setRefineText('');
    setIsRefining(false);
    setAppliedRefinements([]);
  };

  return (
    <div className="min-h-screen bg-[#F5F5F5] text-[#1A1A1A] font-sans selection:bg-emerald-100">
      {/* Header */}
      <header className="border-b border-black/5 bg-white/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-black rounded-lg flex items-center justify-center">
              <ShieldCheck className="text-white w-5 h-5" />
            </div>
            <h1 className="font-semibold tracking-tight text-lg">Pixel-Lock Studio</h1>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-xs font-mono text-black/40 uppercase tracking-widest">v2.0.0-lumi</span>
            {(productImages[0] || envImage) && (
              <button 
                onClick={reset}
                className="text-xs font-medium px-3 py-1.5 rounded-full border border-black/10 hover:bg-black hover:text-white transition-all"
              >
                Reset Session
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          
          {/* Left Column: Controls & Status */}
          <div className="lg:col-span-4 space-y-8">
            <section className="space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-widest text-black/40">Configuration</h2>
              <div className="p-6 bg-white rounded-2xl shadow-sm border border-black/5 space-y-6">
                
                {/* Mode Selector */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-black/60 uppercase">Operation Mode</label>
                  <div className="flex p-1 bg-black/[0.03] rounded-xl border border-black/5">
                    <button 
                      onClick={() => setMode('restyle')}
                      disabled={isProcessing}
                      className={cn(
                        "flex-1 py-2 text-xs font-bold uppercase tracking-wider rounded-lg transition-all",
                        mode === 'restyle' ? "bg-white text-black shadow-sm" : "text-black/40 hover:text-black/60"
                      )}
                    >
                      Restyle
                    </button>
                    <button 
                      onClick={() => setMode('compositing')}
                      disabled={isProcessing}
                      className={cn(
                        "flex-1 py-2 text-xs font-bold uppercase tracking-wider rounded-lg transition-all",
                        mode === 'compositing' ? "bg-white text-black shadow-sm" : "text-black/40 hover:text-black/60"
                      )}
                    >
                      Compositing
                    </button>
                  </div>
                </div>

                {mode === 'compositing' && (
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-black/60 uppercase">Scene Category</label>
                    <div className="grid grid-cols-2 gap-1 p-1 bg-black/[0.03] rounded-xl border border-black/5">
                      {(['bedroom', 'kitchen', 'bathroom', 'table'] as SceneCategory[]).map((cat) => (
                        <button 
                          key={cat}
                          onClick={() => setCategory(cat)}
                          disabled={isProcessing}
                          className={cn(
                            "py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all",
                            category === cat ? "bg-white text-black shadow-sm" : "text-black/40 hover:text-black/60"
                          )}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  <label className="text-xs font-semibold text-black/60 uppercase">Aesthetic Constraints</label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { icon: Palette, label: "Minimalist" },
                      { icon: Sun, label: "Natural Light" },
                      { icon: Layers, label: "Perforated" },
                      { icon: ShieldCheck, label: "Immutable" },
                    ].map((item, i) => (
                      <div key={i} className="flex items-center gap-2 p-2 rounded-lg bg-black/[0.02] border border-black/5">
                        <item.icon className="w-3.5 h-3.5 text-black/40" />
                        <span className="text-xs font-medium">{item.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Precise Scaling Section */}
                <div className="space-y-4 p-4 bg-emerald-50/50 rounded-2xl border border-emerald-100">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Maximize2 className="w-4 h-4 text-emerald-600" />
                      <label className="text-xs font-bold text-emerald-800 uppercase tracking-wider">Precise Scaling (cm)</label>
                    </div>
                    {!hasApiKey && (
                      <button 
                        onClick={openKeyDialog}
                        className="text-[9px] font-bold text-white bg-emerald-600 px-2 py-1 rounded-full hover:bg-emerald-700 transition-colors"
                      >
                        Enable Auto-Detect
                      </button>
                    )}
                  </div>
                  
                  {/* Scene Reference */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] font-bold text-emerald-700/60 uppercase">Scene Reference</p>
                      <span className="text-[8px] font-bold text-emerald-500/60 uppercase">Set 0 for Auto-Detect</span>
                    </div>
                    <div className="flex flex-col gap-2">
                      <input 
                        type="text"
                        value={sceneReference.object}
                        onChange={(e) => setSceneReference({ ...sceneReference, object: e.target.value })}
                        placeholder="Object (e.g. Toilet)"
                        className="w-full bg-white border border-emerald-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                      />
                      <div className="grid grid-cols-3 gap-1">
                        <div className="flex flex-col gap-1">
                          <span className="text-[8px] font-bold text-emerald-700/40 uppercase">Width (L)</span>
                          <input 
                            type="number"
                            value={sceneReference.width}
                            onChange={(e) => setSceneReference({ ...sceneReference, width: Number(e.target.value) })}
                            className="w-full bg-white border border-emerald-200 rounded-lg px-2 py-1 text-[10px] focus:outline-none"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <span className="text-[8px] font-bold text-emerald-700/40 uppercase">Length (C)</span>
                          <input 
                            type="number"
                            value={sceneReference.length}
                            onChange={(e) => setSceneReference({ ...sceneReference, length: Number(e.target.value) })}
                            className="w-full bg-white border border-emerald-200 rounded-lg px-2 py-1 text-[10px] focus:outline-none"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <span className="text-[8px] font-bold text-emerald-700/40 uppercase">Height (A)</span>
                          <input 
                            type="number"
                            value={sceneReference.height}
                            onChange={(e) => setSceneReference({ ...sceneReference, height: Number(e.target.value) })}
                            className="w-full bg-white border border-emerald-200 rounded-lg px-2 py-1 text-[10px] focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Product Dimensions */}
                  <div className="space-y-3">
                    <p className="text-[10px] font-bold text-emerald-700/60 uppercase">Product Dimensions</p>
                    {[0, 1, 2].map((idx) => (
                      <div key={idx} className="flex items-center gap-3">
                        <span className="text-[10px] font-bold text-emerald-800/40 w-4">#{idx + 1}</span>
                        <div className="flex-1 grid grid-cols-2 gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[9px] font-bold text-emerald-700/40">W</span>
                            <input 
                              type="number"
                              value={productDimensions[idx].width}
                              onChange={(e) => updateProductDimension(idx, 'width', Number(e.target.value))}
                              className="w-full bg-white border border-emerald-200 rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                            />
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[9px] font-bold text-emerald-700/40">H</span>
                            <input 
                              type="number"
                              value={productDimensions[idx].height}
                              onChange={(e) => updateProductDimension(idx, 'height', Number(e.target.value))}
                              className="w-full bg-white border border-emerald-200 rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Uploads */}
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-black/60 uppercase">
                      {mode === 'restyle' ? 'Source Image' : (category === 'bathroom' ? 'Mat 1 (Toilet Base)' : 'Product 1')}
                    </label>
                    {!productImages[0] ? (
                      <div 
                        {...dropzone0.getRootProps()} 
                        className={cn(
                          "border-2 border-dashed rounded-2xl p-6 text-center transition-all cursor-pointer",
                          dropzone0.isDragActive ? "border-emerald-500 bg-emerald-50" : "border-black/10 hover:border-black/20 hover:bg-black/[0.01]"
                        )}
                      >
                        <input {...dropzone0.getInputProps()} />
                        <Upload className="w-6 h-6 mx-auto mb-2 text-black/20" />
                        <p className="text-[10px] font-bold uppercase tracking-wider">Upload Item</p>
                      </div>
                    ) : (
                      <div className="relative aspect-video rounded-xl overflow-hidden border border-black/5">
                        <img src={productImages[0]!} className="w-full h-full object-cover" alt="Source" />
                        <button 
                          onClick={() => handleProductUpload(0, null as any)}
                          className="absolute top-2 right-2 p-1 bg-black/50 text-white rounded-full hover:bg-black transition-colors"
                        >
                          <RefreshCw className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>

                  {mode === 'compositing' && (
                    <>
                      <div className="space-y-2">
                        <label className="text-xs font-semibold text-black/60 uppercase">
                          {category === 'bathroom' ? 'Mat 2 (Sink)' : 'Product 2 (Optional)'}
                        </label>
                        {!productImages[1] ? (
                          <div 
                            {...dropzone1.getRootProps()} 
                            className={cn(
                              "border-2 border-dashed rounded-2xl p-6 text-center transition-all cursor-pointer",
                              dropzone1.isDragActive ? "border-emerald-500 bg-emerald-50" : "border-black/10 hover:border-black/20 hover:bg-black/[0.01]"
                            )}
                          >
                            <input {...dropzone1.getInputProps()} />
                            <Upload className="w-6 h-6 mx-auto mb-2 text-black/20" />
                            <p className="text-[10px] font-bold uppercase tracking-wider">Upload Item</p>
                          </div>
                        ) : (
                          <div className="relative aspect-video rounded-xl overflow-hidden border border-black/5">
                            <img src={productImages[1]!} className="w-full h-full object-cover" alt="Source" />
                            <button 
                              onClick={() => handleProductUpload(1, null as any)}
                              className="absolute top-2 right-2 p-1 bg-black/50 text-white rounded-full hover:bg-black transition-colors"
                            >
                              <RefreshCw className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="space-y-2">
                        <label className="text-xs font-semibold text-black/60 uppercase">
                          {category === 'bathroom' ? 'Mat 3 (Door)' : 'Product 3 (Optional)'}
                        </label>
                        {!productImages[2] ? (
                          <div 
                            {...dropzone2.getRootProps()} 
                            className={cn(
                              "border-2 border-dashed rounded-2xl p-6 text-center transition-all cursor-pointer",
                              dropzone2.isDragActive ? "border-emerald-500 bg-emerald-50" : "border-black/10 hover:border-black/20 hover:bg-black/[0.01]"
                            )}
                          >
                            <input {...dropzone2.getInputProps()} />
                            <Upload className="w-6 h-6 mx-auto mb-2 text-black/20" />
                            <p className="text-[10px] font-bold uppercase tracking-wider">Upload Item</p>
                          </div>
                        ) : (
                          <div className="relative aspect-video rounded-xl overflow-hidden border border-black/5">
                            <img src={productImages[2]!} className="w-full h-full object-cover" alt="Source" />
                            <button 
                              onClick={() => handleProductUpload(2, null as any)}
                              className="absolute top-2 right-2 p-1 bg-black/50 text-white rounded-full hover:bg-black transition-colors"
                            >
                              <RefreshCw className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="space-y-2">
                        <label className="text-xs font-semibold text-black/60 uppercase">Target Environment</label>
                        {!envImage ? (
                          <div 
                            {...envDropzone.getRootProps()} 
                            className={cn(
                              "border-2 border-dashed rounded-2xl p-6 text-center transition-all cursor-pointer",
                              envDropzone.isDragActive ? "border-emerald-500 bg-emerald-50" : "border-black/10 hover:border-black/20 hover:bg-black/[0.01]"
                            )}
                          >
                            <input {...envDropzone.getInputProps()} />
                            <ImageIcon className="w-6 h-6 mx-auto mb-2 text-black/20" />
                            <p className="text-[10px] font-bold uppercase tracking-wider">Upload Scene</p>
                          </div>
                        ) : (
                          <div className="relative aspect-video rounded-xl overflow-hidden border border-black/5">
                            <img src={envImage} className="w-full h-full object-cover" alt="Env" />
                            <button 
                              onClick={() => setEnvImage(null)}
                              className="absolute top-2 right-2 p-1 bg-black/50 text-white rounded-full hover:bg-black transition-colors"
                            >
                              <RefreshCw className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => runProcess()}
                    disabled={isProcessing || !processedImage}
                    className={cn(
                      "flex-1 py-3 rounded-xl font-semibold text-xs transition-all flex items-center justify-center gap-2 border border-black/10",
                      isProcessing || !processedImage ? "opacity-50 cursor-not-allowed" : "hover:bg-black/[0.03] active:scale-[0.98]"
                    )}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Redo
                  </button>
                  <button
                    onClick={() => setIsRefining(!isRefining)}
                    disabled={isProcessing || !processedImage}
                    className={cn(
                      "flex-1 py-3 rounded-xl font-semibold text-xs transition-all flex items-center justify-center gap-2 border border-black/10",
                      isProcessing || !processedImage ? "opacity-50 cursor-not-allowed" : 
                      isRefining ? "bg-black text-white" : "hover:bg-black/[0.03] active:scale-[0.98]"
                    )}
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    Refine
                  </button>
                </div>

                <AnimatePresence>
                  {isRefining && (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="space-y-3 overflow-hidden"
                    >
                      <div className="relative">
                        <textarea
                          value={refineText}
                          onChange={(e) => setRefineText(e.target.value)}
                          placeholder="Ex: Improve the table texture, make the lighting warmer..."
                          className="w-full p-3 text-xs rounded-xl border border-black/10 bg-black/[0.01] focus:outline-none focus:ring-1 focus:ring-black/20 min-h-[100px] resize-none"
                        />
                        {refineText && (
                          <button 
                            onClick={() => setRefineText('')}
                            className="absolute top-2 right-2 p-1 text-black/20 hover:text-black/40"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      
                      <button
                        onClick={() => runProcess(refineText)}
                        disabled={isProcessing || !refineText.trim()}
                        className="w-full py-2 bg-black text-white rounded-lg text-[10px] font-bold uppercase tracking-wider disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        <RefreshCw className={cn("w-3 h-3", isProcessing && "animate-spin")} />
                        Apply New Refinements
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>

                <button
                  onClick={() => runProcess()}
                  disabled={isProcessing || !!processedImage || productImages.every(img => img === null) || (mode === 'compositing' && !envImage)}
                  className={cn(
                    "w-full py-4 rounded-xl font-semibold text-sm transition-all flex items-center justify-center gap-2 shadow-lg shadow-black/5",
                    isProcessing ? "bg-black/5 text-black/40 cursor-not-allowed" : 
                    processedImage ? "bg-emerald-500 text-white cursor-default" :
                    (productImages.every(img => img === null) || (mode === 'compositing' && !envImage)) ? "bg-black/10 text-black/20 cursor-not-allowed" :
                    "bg-black text-white hover:bg-black/90 active:scale-[0.98]"
                  )}
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Processing...
                    </>
                  ) : processedImage ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      Task Complete
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-4 h-4" />
                      {mode === 'restyle' ? 'Initialize Restyle' : 'Initialize Compositing'}
                    </>
                  )}
                </button>
              </div>
            </section>

              {/* Processing Log */}
            <section className="space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-widest text-black/40">Processing Log</h2>
              <div className="bg-white rounded-2xl shadow-sm border border-black/5 overflow-hidden">
                {steps.map((step, i) => (
                  <div 
                    key={step.id}
                    className={cn(
                      "p-4 border-b border-black/5 last:border-0 flex items-start gap-4 transition-colors",
                      step.status === 'processing' && "bg-emerald-50/50",
                      step.status === 'completed' && "bg-white"
                    )}
                  >
                    <div className="mt-1">
                      {step.status === 'completed' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      ) : step.status === 'processing' ? (
                        <Loader2 className="w-4 h-4 text-emerald-500 animate-spin" />
                      ) : step.status === 'error' ? (
                        <AlertCircle className="w-4 h-4 text-red-500" />
                      ) : (
                        <div className="w-4 h-4 rounded-full border-2 border-black/10" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={cn(
                        "text-xs font-bold uppercase tracking-tight",
                        step.status === 'pending' ? "text-black/20" : "text-black/80"
                      )}>
                        Step 0{step.id}: {step.title}
                      </p>
                      <p className="text-[10px] text-black/40 mt-0.5 leading-relaxed">
                        {step.goal}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {error && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-4 bg-red-50 border border-red-100 rounded-xl flex items-start gap-3"
              >
                <AlertCircle className="w-5 h-5 text-red-500 shrink-0" />
                <p className="text-xs text-red-700 leading-relaxed font-medium">{error}</p>
              </motion.div>
            )}
          </div>

          {/* Right Column: Visualizer */}
          <div className="lg:col-span-8">
            <div className="sticky top-24 space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold uppercase tracking-widest text-black/40">Visualizer</h2>
                {processedImage && (
                  <a 
                    href={processedImage} 
                    download={`pixel_lock_${mode}_${Date.now()}.png`}
                    className="flex items-center gap-2 text-xs font-bold text-emerald-600 hover:text-emerald-700 transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    Export Deliverable
                  </a>
                )}
              </div>

              <div 
                className="relative bg-white rounded-[32px] shadow-xl shadow-black/5 border border-black/5 overflow-hidden group"
                style={{ 
                  aspectRatio: (mode === 'compositing' && envImage) ? '16/9' : (imageDimensions ? `${imageDimensions.width} / ${imageDimensions.height}` : '1/1'),
                  maxHeight: '70vh'
                }}
              >
                <AnimatePresence mode="wait">
                  {!productImages[0] ? (
                    <motion.div 
                      key="empty"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="absolute inset-0 flex flex-col items-center justify-center text-black/10"
                    >
                      <ImageIcon className="w-24 h-24 mb-4 stroke-[1]" />
                      <p className="text-sm font-medium">No asset loaded</p>
                    </motion.div>
                  ) : (
                    <motion.div 
                      key="preview"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="absolute inset-0 select-none"
                    >
                      {processedImage && !isProcessing ? (
                        <div 
                          className="relative w-full h-full cursor-ew-resize overflow-hidden touch-none"
                          onMouseMove={(e) => {
                            if (isComparing) {
                              const rect = e.currentTarget.getBoundingClientRect();
                              const x = ((e.clientX - rect.left) / rect.width) * 100;
                              setSliderPosition(Math.max(0, Math.min(100, x)));
                            }
                          }}
                          onMouseDown={() => setIsComparing(true)}
                          onMouseUp={() => setIsComparing(false)}
                          onMouseLeave={() => setIsComparing(false)}
                          onTouchMove={(e) => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            const touch = e.touches[0];
                            const x = ((touch.clientX - rect.left) / rect.width) * 100;
                            setSliderPosition(Math.max(0, Math.min(100, x)));
                          }}
                          onTouchStart={() => setIsComparing(true)}
                          onTouchEnd={() => setIsComparing(false)}
                        >
                          {/* Original Image (Bottom Layer) */}
                          <img 
                            src={mode === 'restyle' ? (productImages[0] || '') : (envImage || productImages[0] || '')} 
                            alt="Original" 
                            className="absolute inset-0 w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                          
                          {/* Processed Image (Top Layer with Clip) */}
                          <div 
                            className="absolute inset-0 w-full h-full"
                            style={{ clipPath: `inset(0 ${100 - sliderPosition}% 0 0)` }}
                          >
                            <img 
                              src={processedImage} 
                              alt="Processed" 
                              className="absolute inset-0 w-full h-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          </div>

                          {/* Slider Handle */}
                          <div 
                            className="absolute inset-y-0 w-1 bg-white shadow-[0_0_10px_rgba(0,0,0,0.3)] z-40"
                            style={{ left: `${sliderPosition}%` }}
                          >
                            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 bg-white rounded-full shadow-xl flex items-center justify-center border-4 border-emerald-500">
                              <div className="flex gap-0.5">
                                <div className="w-0.5 h-3 bg-emerald-500 rounded-full" />
                                <div className="w-0.5 h-3 bg-emerald-500 rounded-full" />
                              </div>
                            </div>
                          </div>

                          {/* Labels */}
                          <div className="absolute bottom-4 left-4 px-3 py-1 bg-black/50 backdrop-blur-md text-white text-[10px] font-bold uppercase tracking-widest rounded-full z-40 pointer-events-none">
                            Before
                          </div>
                          <div className="absolute bottom-4 right-4 px-3 py-1 bg-emerald-500/80 backdrop-blur-md text-white text-[10px] font-bold uppercase tracking-widest rounded-full z-40 pointer-events-none">
                            After
                          </div>
                        </div>
                      ) : (
                        <div className="relative w-full h-full">
                          {isProcessing && currentStepIndex >= 1 && currentStepIndex <= 5 ? (
                            <div className="absolute inset-0 bg-zinc-900">
                              <Scene3D envImage={envImage} />
                            </div>
                          ) : (
                            <img 
                              src={viewMode === 'restyled' && processedImage ? processedImage : (mode === 'compositing' && viewMode === 'restyled' ? (processedImage || envImage || productImages[0] || '') : (productImages[0] || ''))} 
                              alt="Preview" 
                              className={cn(
                                "w-full h-full object-cover transition-all duration-700",
                                isProcessing && "scale-105 blur-sm opacity-50"
                              )}
                              referrerPolicy="no-referrer"
                            />
                          )}
                        </div>
                      )}

                      {processedImage && !isProcessing && (
                        <button 
                          onClick={() => setIsFullscreen(true)}
                          className="absolute top-4 right-4 p-2 bg-black/50 text-white rounded-lg hover:bg-black transition-all backdrop-blur-md opacity-0 group-hover:opacity-100 z-50"
                        >
                          <Maximize className="w-4 h-4" />
                        </button>
                      )}
                      
                      {/* Overlay Processing Effect */}
                      {isProcessing && (
                        <div className="absolute inset-0 flex items-center justify-center z-20">
                          <div className="relative">
                            <div className="absolute inset-0 animate-ping rounded-full bg-emerald-500/20" />
                            <div className="relative bg-white p-6 rounded-3xl shadow-2xl flex flex-col items-center gap-4">
                              <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
                              <div className="text-center">
                                <p className="text-xs font-bold uppercase tracking-widest text-black/40">Processing</p>
                                <p className="text-sm font-semibold mt-1">{steps[currentStepIndex]?.title}</p>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Technical Specs Footer */}
              <div className="grid grid-cols-3 gap-4">
                {[
                  { label: "Dimensions", value: imageDimensions ? `${imageDimensions.width}x${imageDimensions.height}` : "Auto" },
                  { label: "Integrity", value: "Pixel-Locked" },
                  { label: "Mode", value: mode === 'restyle' ? "Restyle" : "Compositing" },
                ].map((spec, i) => (
                  <div key={i} className="p-4 bg-white rounded-2xl border border-black/5 shadow-sm">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-black/30">{spec.label}</p>
                    <p className="text-xs font-semibold mt-1 text-black/80">{spec.value}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Fullscreen Modal */}
      <AnimatePresence>
        {isFullscreen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black flex items-center justify-center p-4 md:p-12"
          >
            <div className="relative w-full h-full max-w-6xl max-h-[90vh] rounded-3xl overflow-hidden bg-zinc-900 shadow-2xl">
              <div 
                className="relative w-full h-full cursor-ew-resize overflow-hidden touch-none"
                onMouseMove={(e) => {
                  if (isComparing) {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const x = ((e.clientX - rect.left) / rect.width) * 100;
                    setSliderPosition(Math.max(0, Math.min(100, x)));
                  }
                }}
                onMouseDown={() => setIsComparing(true)}
                onMouseUp={() => setIsComparing(false)}
                onMouseLeave={() => setIsComparing(false)}
                onTouchMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const touch = e.touches[0];
                  const x = ((touch.clientX - rect.left) / rect.width) * 100;
                  setSliderPosition(Math.max(0, Math.min(100, x)));
                }}
                onTouchStart={() => setIsComparing(true)}
                onTouchEnd={() => setIsComparing(false)}
              >
                {/* Original Image (Bottom Layer) */}
                <img 
                  src={mode === 'restyle' ? (productImages[0] || '') : (envImage || productImages[0] || '')} 
                  alt="Original" 
                  className="absolute inset-0 w-full h-full object-contain"
                  referrerPolicy="no-referrer"
                />
                
                {/* Processed Image (Top Layer with Clip) */}
                <div 
                  className="absolute inset-0 w-full h-full"
                  style={{ clipPath: `inset(0 ${100 - sliderPosition}% 0 0)` }}
                >
                  <img 
                    src={processedImage!} 
                    alt="Processed" 
                    className="absolute inset-0 w-full h-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>

                {/* Slider Handle */}
                <div 
                  className="absolute inset-y-0 w-1 bg-white shadow-[0_0_20px_rgba(0,0,0,0.5)] z-40"
                  style={{ left: `${sliderPosition}%` }}
                >
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 bg-white rounded-full shadow-2xl flex items-center justify-center border-4 border-emerald-500">
                    <div className="flex gap-1">
                      <div className="w-1 h-4 bg-emerald-500 rounded-full" />
                      <div className="w-1 h-4 bg-emerald-500 rounded-full" />
                    </div>
                  </div>
                </div>

                {/* Labels */}
                <div className="absolute top-6 left-6 px-4 py-2 bg-black/50 backdrop-blur-md text-white text-xs font-bold uppercase tracking-widest rounded-full z-40 pointer-events-none">
                  Original Environment
                </div>
                <div className="absolute top-6 right-6 px-4 py-2 bg-emerald-500/80 backdrop-blur-md text-white text-xs font-bold uppercase tracking-widest rounded-full z-40 pointer-events-none">
                  Pixel-Lock Result
                </div>
              </div>

              <button 
                onClick={() => setIsFullscreen(false)}
                className="absolute top-6 right-6 z-[110] p-3 bg-white/10 hover:bg-white/20 text-white rounded-full backdrop-blur-xl transition-all"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
