// Current search keyword
let currentKeyword = '';

// DOM elements
const pages = document.querySelectorAll('.page');
const navLinks = document.querySelectorAll('.nav-link');
const searchForm = document.getElementById('search-form');
const searchInput = document.getElementById('search-input');
const corpusStats = document.getElementById('corpus-stats');
const currentKeywordEl = document.getElementById('current-keyword');
const frequencyCount = document.getElementById('frequency-count');
const topWordsList = document.getElementById('top-words-list');
const viewContextBtn = document.getElementById('view-context-btn');
const contextKeywordEl = document.getElementById('context-keyword');
const contextExamples = document.getElementById('context-examples');
const backToFrequencyBtn = document.getElementById('back-to-frequency');

// Upload elements
const uploadForm = document.getElementById('upload-form');
const uploadStatus = document.getElementById('upload-status');

// Document viewing elements
const documentNavLink = document.getElementById('document-nav-link');
const backToContextBtn = document.getElementById('back-to-context');
const documentTitleEl = document.getElementById('document-title');
const documentGenreEl = document.getElementById('document-genre');
const documentSourceEl = document.getElementById('document-source');
const documentContentEl = document.getElementById('document-content');

// Language elements
const langEnBtn = document.getElementById('lang-en');
const langZuBtn = document.getElementById('lang-zu');

// Current document ID being viewed
let currentDocumentId = null;

// Current language
let currentLanguage = 'en';

// Backend API base URL
const API_URL = "http://127.0.0.1:8000";

// Language translations
const translations = {
    en: {
        // Status messages
        'loadingStats': 'Loading statistics...',
        'errorLoadingStats': 'Error loading statistics:',
        'searchError': 'Search error:',
        'searchFailed': 'Search failed:',
        'uploading': 'Uploading...',
        'uploadSuccess': 'uploaded successfully!',
        'uploadError': 'Upload error:',
        'noFileSelected': 'Please select a file',
        'documentError': 'Error loading document:',
        'noContextInfo': 'No information about this word in the corpus.',
        'errorLoadingContext': 'Error loading context:',
        'errorLoadingTopWords': 'Error loading top words:',
        
        // Frequency messages
        'frequencyResult': 'This word appears',
        'timesInCorpus': 'times in the entire corpus.',
        'inDocuments': 'in',
        'documents': 'documents',
        'wordFrequency': 'Word Frequency',
        'mostFrequentWords': 'Most frequent words in the corpus',
        
        // Genre names for stats
        'news': 'News articles',
        'literature': 'Books',
        'conversation': 'Conversations',
        'other': 'Other',
        'total': 'Total'
    },
    zu: {
        // Status messages
        'loadingStats': 'Ilayisha izibalo...',
        'errorLoadingStats': 'Iphutha ekulayisheni kwezibalo:',
        'searchError': 'Iphutha lokusesha:',
        'searchFailed': 'Ukusesha kwehlulekile:',
        'uploading': 'Iyalayisha...',
        'uploadSuccess': 'ilayishwe ngempumelelo!',
        'uploadError': 'Iphutha ekulayisheni:',
        'noFileSelected': 'Sicela ukhethe ifayela',
        'documentError': 'Iphutha ekulayisheni kombhalo:',
        'noContextInfo': 'Alukho ulwazi mayelana naleli gama esiqoqweni.',
        'errorLoadingContext': 'Iphutha ekulayisheni komongo:',
        'errorLoadingTopWords': 'Iphutha ekulayisheni kwamagama aphezulu:',
        
        // Frequency messages
        'frequencyResult': 'Leli gama livela',
        'timesInCorpus': 'izikhathi esiqoqweni sonke.',
        'inDocuments': 'kuma',
        'documents': 'umbhalo',
        'wordFrequency': 'Amandla Egeama',
        'mostFrequentWords': 'Amagama avame ukubonakala esiqoqweni',
        
        // Genre names for stats
        'news': 'Izindatshana zezindaba',
        'literature': 'Izincwadi',
        'conversation': 'Izingxoxo',
        'other': 'Okunye',
        'total': 'Isamba'
    }
};

// Initialize the app
function init() {
    searchForm.addEventListener('submit', handleSearch);
    navLinks.forEach(link => link.addEventListener('click', handleNavClick));
    viewContextBtn.addEventListener('click', () => showPage('context'));
    backToFrequencyBtn.addEventListener('click', () => showPage('frequency'));
    backToContextBtn.addEventListener('click', () => showPage('context'));
    uploadForm.addEventListener('submit', handleUpload);
    
    // Language switcher event listeners
    langEnBtn.addEventListener('click', () => switchLanguage('en'));
    langZuBtn.addEventListener('click', () => switchLanguage('zu'));
    
    // Add click listener for document nav link
    documentNavLink.addEventListener('click', handleNavClick);
    
    // Initialize with English
    switchLanguage('en');
    updateCorpusStats();
}

// Switch language
function switchLanguage(lang) {
    currentLanguage = lang;
    
    // Update active language button
    langEnBtn.classList.toggle('active', lang === 'en');
    langZuBtn.classList.toggle('active', lang === 'zu');
    
    // Update all translatable elements
    updateUIText();
    
    // Update dynamic content
    updateCorpusStats();
    
    // If we're on frequency page and have a keyword, update it
    if (currentKeyword && !document.getElementById('frequency-page').classList.contains('hidden')) {
        updateFrequencyDisplay();
    }
    
    // If we're on context page, update context
    if (currentKeyword && !document.getElementById('context-page').classList.contains('hidden')) {
        updateContextPage();
    }
}

// Update all UI text based on current language
function updateUIText() {
    // Update elements with data attributes
    document.querySelectorAll('[data-en], [data-zu]').forEach(element => {
        const text = element.getAttribute(`data-${currentLanguage}`);
        if (text) {
            element.textContent = text;
        }
    });
    
    // Update placeholders
    document.querySelectorAll('[data-en-placeholder], [data-zu-placeholder]').forEach(element => {
        const placeholder = element.getAttribute(`data-${currentLanguage}-placeholder`);
        if (placeholder) {
            element.placeholder = placeholder;
        }
    });
    
    // Update select options
    document.querySelectorAll('option[data-en], option[data-zu]').forEach(option => {
        const text = option.getAttribute(`data-${currentLanguage}`);
        if (text) {
            option.textContent = text;
        }
    });
}

// Get translation for a key
function getTranslation(key) {
    return translations[currentLanguage][key] || key;
}

// Fetch corpus statistics from backend
async function updateCorpusStats() {
    try {
        const res = await fetch(`${API_URL}/stats/`);
        if (!res.ok) {
            throw new Error(`HTTP error! status: ${res.status}`);
        }
        const stats = await res.json();

        if (stats.error) {
            console.error("Server error:", stats.error);
            corpusStats.innerHTML = `<li>${getTranslation('errorLoadingStats')} ${stats.error}</li>`;
            return;
        }

        // Format genre statistics
        let genreStats = '';
        if (stats.genre_stats && stats.genre_stats.length > 0) {
            stats.genre_stats.forEach(genre => {
                const genreName = getTranslation(genre.genre) || genre.genre;
                genreStats += `<li>${genreName} (${genre.count})</li>`;
            });
        }

        corpusStats.innerHTML = `
            ${genreStats}
            <li><strong>${getTranslation('total')}: ${stats.total_documents} documents, ${stats.total_words} words</strong></li>
        `;
    } catch (error) {
        console.error("Error fetching corpus stats:", error);
        corpusStats.innerHTML = `<li>${getTranslation('errorLoadingStats')} ${error.message}</li>`;
    }
}

// Handle search form submission
async function handleSearch(e) {
    e.preventDefault();
    currentKeyword = searchInput.value.trim();
    
    if (currentKeyword) {
        try {
            const res = await fetch(`${API_URL}/search/`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ keyword: currentKeyword })
            });
            
            if (!res.ok) {
                throw new Error(`HTTP error! status: ${res.status}`);
            }
            
            const data = await res.json();
            
            if (data.error) {
                console.error("Search error:", data.error);
                alert(`${getTranslation('searchError')} ${data.error}`);
                return;
            }

            // Update frequency display with the search results
            updateFrequencyDisplay(data);
            showPage('frequency');
            
        } catch (error) {
            console.error("Error during search:", error);
            alert(`${getTranslation('searchFailed')} ${error.message}`);
        }
    }
}

// Update frequency display with search results
function updateFrequencyDisplay(searchData = null) {
    if (!searchData && currentKeyword) {
        // If no search data provided but we have a keyword, fetch it
        handleSearch(new Event('submit'));
        return;
    }
    
    if (!searchData) return;
    
    currentKeywordEl.textContent = currentKeyword;
    frequencyCount.textContent = searchData.frequency;
    
    // Update the frequency result text
    const frequencyResult = document.querySelector('.frequency-result');
    if (frequencyResult) {
        frequencyResult.innerHTML = `
            <p>
                ${getTranslation('frequencyResult')} 
                <strong id="frequency-count">${searchData.frequency}</strong> 
                ${getTranslation('timesInCorpus')}
                ${searchData.documents_with_word ? 
                    `(${getTranslation('inDocuments')} <strong>${searchData.documents_with_word}</strong> ${getTranslation('documents')})` 
                    : ''}
            </p>
            ${searchData.message ? `<p class="search-message">${searchData.message}</p>` : ''}
        `;
    }
    
    // Update top words
    updateTopWords();
}

// Handle file upload
async function handleUpload(e) {
    e.preventDefault();
    
    const title = document.getElementById('document-title').value;
    const genre = document.getElementById('document-genre').value;
    const source = document.getElementById('document-source').value;
    const fileInput = document.getElementById('document-file');
    const file = fileInput.files[0];
    
    if (!file) {
        showUploadStatus(getTranslation('noFileSelected'), 'error');
        return;
    }
    
    const formData = new FormData();
    formData.append('title', title);
    formData.append('genre', genre);
    formData.append('source', source);
    formData.append('file', file);
    
    try {
        showUploadStatus(getTranslation('uploading'), '');
        
        const res = await fetch(`${API_URL}/upload/`, {
            method: 'POST',
            body: formData
        });
        
        if (!res.ok) {
            const errorData = await res.json();
            throw new Error(errorData.detail || `HTTP error! status: ${res.status}`);
        }
        
        const data = await res.json();
        showUploadStatus(`"${data.title}" ${getTranslation('uploadSuccess')}`, 'success');
        uploadForm.reset();
        
        // Update corpus stats after successful upload
        updateCorpusStats();
        
    } catch (error) {
        console.error('Upload error:', error);
        showUploadStatus(`${getTranslation('uploadError')} ${error.message}`, 'error');
    }
}

// Show upload status message
function showUploadStatus(message, type) {
    uploadStatus.textContent = message;
    uploadStatus.className = 'status-message';
    if (type === 'success') {
        uploadStatus.classList.add('status-success');
    } else if (type === 'error') {
        uploadStatus.classList.add('status-error');
    }
}

// Handle navigation clicks
function handleNavClick(e) {
    e.preventDefault();
    const page = e.target.dataset.page;
    showPage(page);
}

// Show the specified page and hide others
function showPage(pageName) {
    pages.forEach(page => {
        if (page.id === `${pageName}-page`) {
            page.classList.remove('hidden');
        } else {
            page.classList.add('hidden');
        }
    });

    navLinks.forEach(link => {
        if (link.dataset.page === pageName) {
            link.classList.add('active');
        } else {
            link.classList.remove('active');
        }
    });

    // Special handling for document page
    if (pageName === 'document') {
        documentNavLink.classList.remove('hidden');
        documentNavLink.classList.add('active');
    } else {
        documentNavLink.classList.add('hidden');
        documentNavLink.classList.remove('active');
    }

    if (pageName === 'context' && currentKeyword) {
        updateContextPage();
    }
}

// Top words (computed on frontend for now)
async function updateTopWords() {
    try {
        const res = await fetch(`${API_URL}/documents/`);
        if (!res.ok) {
            throw new Error(`HTTP error! status: ${res.status}`);
        }
        
        const docs = await res.json();
        
        if (docs.error) {
            console.error("Error fetching documents:", docs.error);
            topWordsList.innerHTML = `<li>${getTranslation('errorLoadingTopWords')} ${docs.error}</li>`;
            return;
        }

        const wordCounts = {};
        docs.forEach(doc => {
            const words = doc.text.split(/\s+/);
            words.forEach(word => {
                const cleanWord = word.toLowerCase().replace(/[.,!?;:"'()]/g, '');
                if (cleanWord && cleanWord.length > 2) {
                    wordCounts[cleanWord] = (wordCounts[cleanWord] || 0) + 1;
                }
            });
        });

        const topWords = Object.entries(wordCounts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 20);

        topWordsList.innerHTML = topWords
            .map(([word, count]) => `<li>${word} (${count})</li>`)
            .join('');
    } catch (error) {
        console.error("Error fetching top words:", error);
        topWordsList.innerHTML = `<li>${getTranslation('errorLoadingTopWords')} ${error.message}</li>`;
    }
}

// Context display (fetched from backend)
async function updateContextPage() {
    contextKeywordEl.textContent = currentKeyword;

    try {
        const res = await fetch(`${API_URL}/context/`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ keyword: currentKeyword })
        });
        
        if (!res.ok) {
            throw new Error(`HTTP error! status: ${res.status}`);
        }
        
        const contexts = await res.json();
        
        if (contexts.error) {
            console.error("Context error:", contexts.error);
            contextExamples.innerHTML = `<p>${getTranslation('errorLoadingContext')} ${contexts.error}</p>`;
            return;
        }

        if (contexts.length === 0) {
            contextExamples.innerHTML = `<p>${getTranslation('noContextInfo')}</p>`;
            return;
        }

        contextExamples.innerHTML = contexts.map(c => {
            // Highlight the keyword in context
            const highlightedContext = c.context.replace(
                new RegExp(currentKeyword, 'gi'),
                match => `<span class="keyword">${match}</span>`
            );
            
            return `
                <div class="context-card">
                    <h3>
                        <a href="#" class="document-link" data-doc-id="${c.doc_id}">
                            ${c.title} (${c.source})
                        </a>
                    </h3>
                    <p class="context-text">${highlightedContext}</p>
                </div>
            `;
        }).join('');

        // Add click listeners to document links
        document.querySelectorAll('.document-link').forEach(link => {
            link.addEventListener('click', function(e) {
                e.preventDefault();
                const docId = this.getAttribute('data-doc-id');
                if (docId) {
                    viewDocument(parseInt(docId));
                }
            });
        });
    } catch (error) {
        console.error("Error fetching context:", error);
        contextExamples.innerHTML = `<p>${getTranslation('errorLoadingContext')} ${error.message}</p>`;
    }
}

// Function to view a document
async function viewDocument(docId) {
    currentDocumentId = docId;
    
    try {
        const res = await fetch(`${API_URL}/documents/${docId}`);
        if (!res.ok) {
            throw new Error(`HTTP error! status: ${res.status}`);
        }
        
        const doc = await res.json();
        
        if (doc.error) {
            console.error("Document error:", doc.error);
            alert(`${getTranslation('documentError')} ${doc.error}`);
            return;
        }

        // Display the document
        documentTitleEl.textContent = doc.title;
        documentGenreEl.textContent = doc.genre;
        documentSourceEl.textContent = doc.source;
        
        // Format the text with line breaks and highlight the current keyword if available
        let formattedText = doc.text.replace(/\n/g, '<br>');
        if (currentKeyword) {
            formattedText = formattedText.replace(
                new RegExp(currentKeyword, 'gi'),
                match => `<span class="keyword">${match}</span>`
            );
        }
        documentContentEl.innerHTML = formattedText;

        // Show the document page
        showPage('document');
        
    } catch (error) {
        console.error("Error fetching document:", error);
        alert(`${getTranslation('documentError')} ${error.message}`);
    }
}

// Start app
document.addEventListener('DOMContentLoaded', init);