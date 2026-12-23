# LawHelp

**Live demo** [lawhelp-sepia.vercel.app](https://lawhelp-sepia.vercel.app/) · [Browse the legal library](https://lawhelp-sepia.vercel.app/dict) · [Watch the 7-minute demo](https://youtu.be/kxekXso05Qw?si=4PrxJMEL227t8LtC)

LawHelp helps people explore Indian law, understand legal documents, and find lawyers. The app uses Gemini to explain documents and answer questions with references retrieved from Pinecone.

> **Trying the demo?** The legal library is public. Chat, document analysis, case monitoring, and lawyer search require sign-in. Email confirmations are currently limited to project team members. Use fictional questions and sample PDFs only. Some references are historical, so check current official sources before relying on an answer.

## What you can do

| Feature | How it works |
| --- | --- |
| Legal chat | Ask a question in plain language and follow up in the same conversation. Pinecone retrieves relevant passages for Gemini to use in its answer. |
| Document analysis | Upload a sample PDF up to 3 MiB. Get an explanation in English, Hindi, or Marathi and ask about specific clauses. |
| Case monitoring | Run a search to compare a case summary with recent Google News headlines. Review possible matches and open the original reporting. Checks run on demand. |
| Lawyer search | Explore nearby lawyers on a map, filter by practice area and experience, and request an appointment. |
| Lawyer dashboard | Update a public profile, set availability, and manage consultation requests. |
| Legal library | Browse links to legislation, judgments, and legal aid resources without signing in. |

## How it runs

Vercel serves the React and Vite frontend and the [Flask API](frontend/api/lawhelp.py) at `/api/lawhelp`. Flask verifies the user's Supabase session before calling external services.

- **Supabase** handles authentication, PostgreSQL tables with row-level security, and file storage.
- **Gemini** powers chat, PDF explanations, and case analysis. **Pinecone** searches the [legal reference index](ML/CHATBOT/law/prepare_index.py).
- **Leaflet, OpenStreetMap, and Geoapify** support maps and location search. **Tailwind CSS** styles the interface.

## Run the frontend locally

Use Node.js 22 and npm. Clone the repository and install the frontend dependencies.

```sh
git clone https://github.com/yashpatil7788/LawHelp.git
cd LawHelp/frontend
npm ci
```

Create a development Supabase project, run [supabase/schema.sql](supabase/schema.sql) in the SQL Editor, and enable email authentication. Add `http://localhost:5173/auth` to the allowed redirect URLs if Vite uses its default port.

Create `frontend/.env.local` with your development values.

```dotenv
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-publishable-key
VITE_GEOAPIFY_API_KEY=your-geoapify-map-key
```

Run `npm run dev` and open the URL Vite prints, usually [localhost:5173](http://localhost:5173). This starts the browser interface. The AI features also require the Flask function on the same origin.

## Deploy the full app

1. Import the repository into Vercel and set the root directory to `frontend`. The [Vercel configuration](frontend/vercel.json) defines the build output, API function, and client-side routes.
2. Add the three browser variables above. Keep `GOOGLE_API_KEY`, `PINECONE_API_KEY`, and `PINECONE_INDEX_HOST` on the server. Never put private keys in variables prefixed with `VITE_`.
3. Follow the [deployment guide](frontend/DEPLOYMENT.md) to prepare the Pinecone index, configure Supabase redirects, and verify each service. Redeploy after changing the variables so Vite updates feature availability.

Chat and document tools share the Gemini quota. The earlier Flask examples under `ML/` are separate from the deployed API.

## Run the backend tests

From `frontend`, use Python 3.12 in a virtual environment. The tests simulate external services.

```sh
python -m pip install -r requirements.txt
python -m unittest discover -s tests -v
```

## Contributing

Pull requests are welcome. For major changes, please [open an issue](https://github.com/yashpatil7788/LawHelp/issues) first to discuss the proposal.

## License

Distributed under the MIT License.
