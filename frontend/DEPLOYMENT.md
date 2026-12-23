# LawHelp deployment

Vercel builds the Vite app from `frontend` and serves `api/lawhelp.py` as a Flask function on the same origin. The Python examples in `ML` are separate from this deployment. They use shared state and should stay offline.

## Configuration

| Variable | Scope | Purpose |
| --- | --- | --- |
| VITE_SUPABASE_URL | Browser and server | Supabase project URL |
| VITE_SUPABASE_ANON_KEY | Browser and server | Supabase publishable key |
| VITE_GEOAPIFY_API_KEY | Browser | Geocoding and map tiles |
| PINECONE_API_KEY | Server | Reference retrieval |
| PINECONE_INDEX_HOST | Server | Host of the integrated embedding index |
| GOOGLE_API_KEY | Server | Gemini chat, PDF and case analysis |

Keep private keys out of Git and all VITE_ variables. Restrict the map key to the deployed website. Use separate test credentials for previews. Configure the project in Supabase with the production site URL and its exact `/auth` redirect, and enable email authentication. Google and anonymous login appear only when enabled by Supabase. Apply `supabase/schema.sql` to the new project. It grants signed-in users access subject to row ownership. Lawyer profile photos are public and degree files go to private storage.

## Search reference data

Run `ML/CHATBOT/law/prepare_index.py` from a trusted checkout with pypdf and httpx installed to check the record count without accessing Pinecone. With PINECONE_API_KEY in the environment, the `--apply` option creates the lawhelp-references index if needed and writes records to the lawhelp namespace. Set PINECONE_INDEX_HOST from the verified result and redeploy. The script imports the repository's constitutional questions, 2017 procedure handbook and historical IPC notes. Verify the documents and their redistribution rights before indexing. The collection does not establish current law.

## Checks

Run these commands in `frontend` using Python 3.12.

```sh
python -m pip install -r requirements.txt
python -m unittest discover -s tests -v
```

The tests simulate external services. A GET to `/api/lawhelp` checks only the Flask process. A POST without a session should return 401. Test with synthetic accounts and fictional PDFs, including a second account that cannot see the first account's data. Verify the chat, document and case workflows against the actual providers after setting the keys.

## Data handling

This deployment is for demonstration with fictional data. Keep confidential and personal information out of prompts and files. Each chat question goes to Pinecone for retrieval. Gemini receives the question, up to eight previous messages and matching passages. Chat and document analysis share the same Gemini API quota. Gemini receives the PDF with each analysis request and follow-up question. The case monitor sends a fixed legal topic and date range to Google News and compares headlines to a summary using Gemini. Search runs when requested. It does not run on a schedule.

The app accepts PDFs up to 3 MiB. It stores no original PDF in the Flask function. Supabase keeps signed-in users' chat history, document answers, filenames and generated alerts. Provider retention policies apply separately. Do not use this demo to process client records.
