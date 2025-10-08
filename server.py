# server.py - Updated for PostgreSQL
from fastapi import FastAPI, HTTPException, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import psycopg2
import os
import uuid
import docx
import PyPDF2
import io
import re

# Configure your DB connection
db_config = {
    "host": "localhost",
    "user": "postgres",        # change this
    "password": "1234",    # change this
    "database": "mycorpus",    # change this
    "port": "5432"             # change this if needed
}

app = FastAPI()

# Allow frontend (JS fetch) to connect
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # for dev
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Request models
class SearchRequest(BaseModel):
    keyword: str

class TranslationRequest(BaseModel):
    text: str

# Helper function to get database connection
def get_db_connection():
    try:
        conn = psycopg2.connect(**db_config)
        return conn
    except psycopg2.Error as err:
        raise HTTPException(status_code=500, detail=f"Database connection error: {err}")

# Endpoint: Search keyword frequency - IMPROVED VERSION
@app.post("/search/")
def search_keyword(request: SearchRequest):
    keyword = request.keyword.lower().strip()
    
    if not keyword:
        return {"keyword": "", "frequency": 0, "message": "No keyword provided"}
    
    conn = None
    
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # Get all documents
        cursor.execute("SELECT id, text FROM documents")
        texts = cursor.fetchall()
        
        total_frequency = 0
        document_frequencies = []
        
        # Count frequency in each document using regex for accurate word matching
        for doc in texts:
            # Use regex to find whole word matches (case insensitive)
            pattern = r'\b' + re.escape(keyword) + r'\b'
            matches = re.findall(pattern, doc[1].lower())
            doc_frequency = len(matches)
            
            total_frequency += doc_frequency
            
            if doc_frequency > 0:
                document_frequencies.append({
                    "doc_id": doc[0],
                    "frequency": doc_frequency
                })
        
        return {
            "keyword": keyword,
            "frequency": total_frequency,
            "document_breakdown": document_frequencies,
            "documents_with_word": len(document_frequencies),
            "message": f"Found {total_frequency} occurrences in {len(document_frequencies)} documents"
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if conn and conn.closed == 0:
            conn.close()

# Endpoint: Get keyword context - IMPROVED VERSION
@app.post("/context/")
def get_context(request: SearchRequest):
    keyword = request.keyword.lower().strip()
    
    if not keyword:
        return []
    
    conn = None
    
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT id, title, text, source FROM documents")
        docs = cursor.fetchall()
        
        contexts = []
        for doc in docs:
            text = doc[2]
            lower_text = text.lower()
            
            # Use regex to find all occurrences with word boundaries
            pattern = r'\b' + re.escape(keyword) + r'\b'
            matches = list(re.finditer(pattern, lower_text))
            
            for match in matches:
                pos = match.start()
                start = max(0, pos - 100)  # Increased context window
                end = min(len(text), pos + len(keyword) + 100)
                
                # Create snippet with highlighted context
                snippet = text[start:end].replace("\n", " ")
                
                # Add ellipsis if we're not at the start/end
                prefix = "..." if start > 0 else ""
                suffix = "..." if end < len(text) else ""
                
                contexts.append({
                    "doc_id": doc[0],
                    "title": doc[1],
                    "source": doc[3],
                    "context": prefix + snippet + suffix,
                    "position": pos
                })
        
        # Sort by document ID and position
        contexts.sort(key=lambda x: (x["doc_id"], x["position"]))
        
        return contexts
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if conn and conn.closed == 0:
            conn.close()

# Endpoint: Get detailed frequency analysis
@app.post("/frequency-analysis/")
def get_frequency_analysis(request: SearchRequest):
    keyword = request.keyword.lower().strip()
    
    if not keyword:
        return {"keyword": "", "analysis": {}, "message": "No keyword provided"}
    
    conn = None
    
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # Get all documents with their genres
        cursor.execute("SELECT id, title, text, genre, source FROM documents")
        docs = cursor.fetchall()
        
        total_frequency = 0
        genre_breakdown = {}
        document_breakdown = []
        
        for doc in docs:
            pattern = r'\b' + re.escape(keyword) + r'\b'
            matches = re.findall(pattern, doc[2].lower())
            doc_frequency = len(matches)
            
            total_frequency += doc_frequency
            
            # Update genre breakdown
            genre = doc[3] or "unknown"
            if genre not in genre_breakdown:
                genre_breakdown[genre] = 0
            genre_breakdown[genre] += doc_frequency
            
            if doc_frequency > 0:
                document_breakdown.append({
                    "doc_id": doc[0],
                    "title": doc[1],
                    "genre": genre,
                    "source": doc[4],
                    "frequency": doc_frequency
                })
        
        # Sort document breakdown by frequency (descending)
        document_breakdown.sort(key=lambda x: x["frequency"], reverse=True)
        
        return {
            "keyword": keyword,
            "total_frequency": total_frequency,
            "documents_with_word": len(document_breakdown),
            "total_documents": len(docs),
            "genre_breakdown": genre_breakdown,
            "document_breakdown": document_breakdown,
            "frequency_per_document": total_frequency / len(docs) if docs else 0
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if conn and conn.closed == 0:
            conn.close()

# Endpoint: Get all documents
@app.get("/documents/")
def get_documents():
    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT id, title, text, genre, source FROM documents")
        docs = cursor.fetchall()
        
        # Convert to list of dictionaries
        documents = []
        for doc in docs:
            documents.append({
                "id": doc[0],
                "title": doc[1],
                "text": doc[2],
                "genre": doc[3],
                "source": doc[4]
            })
        return documents
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if conn and conn.closed == 0:
            conn.close()

# Endpoint: Get individual document by ID
@app.get("/documents/{doc_id}")
def get_document(doc_id: int):
    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT id, title, text, genre, source FROM documents WHERE id = %s", (doc_id,))
        doc = cursor.fetchone()
        
        if not doc:
            raise HTTPException(status_code=404, detail="Document not found")
        
        return {
            "id": doc[0],
            "title": doc[1],
            "text": doc[2],
            "genre": doc[3],
            "source": doc[4]
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if conn and conn.closed == 0:
            conn.close()

# Endpoint: Upload document
@app.post("/upload/")
async def upload_document(
    title: str = Form(...),
    genre: str = Form(...),
    source: str = Form(...),
    file: UploadFile = File(...)
):
    conn = None
    try:
        # Read file content based on file type
        content = ""
        if file.filename.endswith('.txt'):
            content = (await file.read()).decode('utf-8')
        elif file.filename.endswith('.docx'):
            docx_content = await file.read()
            doc = docx.Document(io.BytesIO(docx_content))
            content = "\n".join([paragraph.text for paragraph in doc.paragraphs])
        elif file.filename.endswith('.pdf'):
            pdf_content = await file.read()
            pdf_reader = PyPDF2.PdfReader(io.BytesIO(pdf_content))
            for page in pdf_reader.pages:
                content += page.extract_text() + "\n"
        else:
            raise HTTPException(status_code=400, detail="Unsupported file format")
        
        # Save to database
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # Check if document with same title already exists
        check_query = "SELECT id FROM documents WHERE title = %s"
        cursor.execute(check_query, (title,))
        if cursor.fetchone():
            raise HTTPException(status_code=400, detail="Document with this title already exists")
        
        # Insert new document
        insert_query = """
        INSERT INTO documents (title, text, genre, source)
        VALUES (%s, %s, %s, %s)
        RETURNING id
        """
        cursor.execute(insert_query, (title, content, genre, source))
        doc_id = cursor.fetchone()[0]
        conn.commit()
        
        return {
            "id": doc_id,
            "title": title,
            "message": "Document uploaded successfully"
        }
        
    except Exception as e:
        if conn:
            conn.rollback()
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if conn and conn.closed == 0:
            conn.close()

# Endpoint: Get corpus statistics
@app.get("/stats/")
def get_corpus_stats():
    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # Get total documents count
        cursor.execute("SELECT COUNT(*) as total FROM documents")
        total_docs = cursor.fetchone()[0]
        
        # Get documents by genre
        cursor.execute("""
            SELECT genre, COUNT(*) as count 
            FROM documents 
            GROUP BY genre
        """)
        genre_stats = cursor.fetchall()
        
        # Get total word count
        cursor.execute("SELECT text FROM documents")
        texts = cursor.fetchall()
        total_words = sum(len(text[0].split()) for text in texts)
        
        # Convert genre stats to list of dictionaries
        genre_stats_list = []
        for stat in genre_stats:
            genre_stats_list.append({
                "genre": stat[0],
                "count": stat[1]
            })
        
        return {
            "total_documents": total_docs,
            "total_words": total_words,
            "genre_stats": genre_stats_list
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if conn and conn.closed == 0:
            conn.close()

# Health check endpoint
@app.get("/health/")
def health_check():
    return {"status": "healthy", "service": "IsiZulu Corpus API"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)