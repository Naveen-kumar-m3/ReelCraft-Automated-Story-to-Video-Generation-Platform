# 🎬 CineFlux AI

**CineFlux AI** is a fully automated, end-to-end cinematic AI movie generator. Feed it a single text prompt, and the pipeline immediately breaks it down into a multi-scene film complete with 8K images, cinematic camera motion, a custom AI Voiceover narrator, specifically timed environmental sound effects, and an epic background score. 

Built on **Next.js 14**, this architectural marvel leverages bleeding-edge open-source tools to enable a nearly **100% Free** movie generation pipeline without relying on predatory API credit loops.

---

## ⚡ Features & The 100% Free Pipeline
- **🧠 Story & Prompt Engineering (Llama-3):** Uses **Groq (llama-3.1-8b)** lightning-fast inference to parse raw user prompts into structured, highly-detailed 2-second film scenes natively output in JSON.
- **🎨 Ultra-Realistic Image Generation (FLUX):** Generates photorealistic base frames for every scene securely via **Pollinations.ai / HuggingFace Serverless**, hitting 100% prompt adherence without credit walls.
- **🎥 Automated Ken Burns Engine (FFmpeg):** Completely bypasses paid AI video APIs (like Runway or Midjourney) by mapping complex mathematical panning, zooming, and tilting over high-res FLUX images directly via local FFmpeg hardware acceleration.
- **🎙 Continuous AI Voiceover (Google TTS):** Programmatically converts the LLM's dynamic story scripts into an actual robot narrator that speaks over the film with mathematically perfect cross-scene timing.
- **🔊 Dynamic Sound Effect Extractor (NLP):** Employs custom algorithmic keyword-extraction to parse the story for sound triggers (e.g., "laser", "wind", "explosion") and dynamically queries the open **MyInstants** API to layer real MP3 sound effects into the specific video scene exactly when the action occurs.
- **🎼 Professional Audio Mixing:** Utilizes advanced generic audio multiplexing (`amix`) to beautifully compress and crossfade 15+ Voiceover/SFX/BGM tracks into a single MP4 with zero overlaps or audio stuttering.

*Premium Fallbacks Included:* Integrates API logic for paying users wanting to swap out the free Ken Burns engine for **Kling**, **Minimax**, **RunwayML Gen-3**, or **Luma Dream Machine**.

---

## 🛠️ Tech Stack
- **Framework:** Next.js 14, React, TypeScript, Tailwind CSS, Framer Motion
- **LLM Agent:** Groq (Llama-3.1-8b)
- **Image Serving:** HuggingFace / Black Forest Labs FLUX.1
- **Video & Audio Rendering:** `fluent-ffmpeg` / `ffmpeg-static`
- **Audio Pipelines:** Google Translate TTS API, MyInstants Soundboard API, SoundHelix BGM.

---

## 🚀 Quick Start

1. **Clone & Install**
   ```bash
   git clone https://github.com/your-username/cineflux-ai.git
   cd cineflux-ai
   npm install
   ```

2. **Environment Variables**
   Create a `.env.local` file in the root of the project:
   ```env
   GROQ_API_KEY=your_groq_key             # Required: Powers the script breakdown
   HUGGINGFACE_API_KEY=your_hf_key        # Optional: For premium HF inference if needed
   KLING_ACCESS_TOKEN=your_kling_jwt      # Optional: Premium video generation
   MINIMAX_API_KEY=your_minimax_key       # Optional: Premium video generation
   RUNWAYML_API_SECRET=your_runway_secret # Optional: Premium video generation
   LUMA_API_KEY=your_luma_key             # Optional: Premium video generation
   ```

3. **Run the Server**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` to access the CineFlux AI Studio.

---

## 💡 Troubleshooting
* **Video Missing Audio on Download?** The download button has been specifically engineered to utilize Binary `Blob` URLs to bypass Chromium limits on mass data string truncation. If you're modifying the `<video>` player, never use an `a.href = data:video...` for high-fidelity outputs.
* **Server 500 on Audio Merge?** Due to strict FFmpeg `amix` volume dropping architecture, the pipeline expects *at least two* distinct audio inputs. If generating without SFX, our custom `amix` bypass logic kicks in natively. Ensure `google-tts-api` network calls aren't firewalled.

---
*Built aggressively to democratize Cinematic AI Generation.*
