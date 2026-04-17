# PawScore AI

PawScore AI is a React mobile-style prototype for dog body condition scoring. It combines:

- Layer 1: breed, age, and weight using an embedded sample dataset
- Layer 2: uploaded image analysis using a sample visual heuristic
- Layer 3: three owner-facing questions
- Final output: body condition score, interpretation, weight chart, and diet plan

## What is included

- Modern single-screen mobile UI built with React and Vite
- Sample breed reference data for common breeds and mixed dogs
- Sample "training" examples for underweight, ideal, and overweight dogs
- Weight-vs-breed growth chart in SVG
- Energy requirement and diet plan generator
- Local report cache using browser localStorage

## Important production note

The current image analysis layer is not a medical-grade ML model. It is an explainable heuristic placeholder that should be replaced with one of these before real deployment:

1. A trained CNN or Vision Transformer model on labeled side/top-view dog images with body condition scores
2. A hosted computer-vision API behind a secure backend
3. A multimodal LLM plus a vet-reviewed rules layer for explanation only

## Suggested production stack

- Frontend: React + Vite
- Backend API: Node.js or Python FastAPI
- Database: PostgreSQL for dogs, assessments, and breed references
- Object storage: S3, Supabase Storage, or Cloudinary for uploaded images
- AI inference:
  - OpenAI vision-capable model for prototype explanation
  - Custom PyTorch or TensorFlow model for trained BCS prediction
- Auth: Clerk, Firebase Auth, or Supabase Auth
- Charts: keep the current SVG chart or swap to Recharts

## Run locally

```bash
npm install
npm run dev
```

## Deploy on GitHub Pages

1. Create a new empty GitHub repository.
2. Push this project to the `main` branch of that repository.
3. In GitHub, open `Settings > Pages`.
4. Set the source to `GitHub Actions`.
5. Push future changes to `main` and GitHub will rebuild and publish the site automatically.

The deployment workflow is already included in `.github/workflows/deploy-pages.yml`.

## Next upgrade path

1. Replace sample breed ranges with vet-validated breed and age reference tables
2. Add a backend endpoint for secure AI diet-plan generation
3. Train a real image model using labeled underweight, normal, and overweight datasets
4. Save reports and historical weigh-ins to a database
5. Export a PDF clinical summary for owners and vets
