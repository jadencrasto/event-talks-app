// Frontend Logic for BigQuery Release Notes Dashboard

let releaseNotesData = [];
let activeCategory = 'all';
let searchQuery = '';

// DOM Elements
const refreshBtn = document.getElementById('refresh-btn');
const refreshIcon = refreshBtn.querySelector('.refresh-icon');
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search');
const tagFilters = document.querySelectorAll('.tag-filter-btn');
const loadingState = document.getElementById('loading-state');
const errorState = document.getElementById('error-state');
const errorMessage = document.getElementById('error-message');
const emptyState = document.getElementById('empty-state');
const timelineContainer = document.getElementById('timeline-container');
const lastUpdatedText = document.getElementById('last-updated-text');
const retryBtn = document.getElementById('retry-btn');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCountProgress = document.getElementById('char-count-progress');
const charCountText = document.getElementById('char-count-text');
const tweetPreviewText = document.getElementById('tweet-preview-text');
const closeModelBtn = document.getElementById('close-modal');
const cancelTweetBtn = document.getElementById('cancel-tweet');
const postTweetBtn = document.getElementById('post-tweet-btn');

// Toast Notification
const toast = document.getElementById('toast');
const toastMessage = document.getElementById('toast-message');

// Initialize SVG Circle Circumference for character count
const circleRadius = 12;
const circleCircumference = 2 * Math.PI * circleRadius;
charCountProgress.style.strokeDasharray = `${circleCircumference} ${circleCircumference}`;
charCountProgress.style.strokeDashoffset = circleCircumference;

// Event Listeners
document.addEventListener('DOMContentLoaded', () => {
    fetchReleaseNotes(false);
});

refreshBtn.addEventListener('click', () => {
    fetchReleaseNotes(true);
});

retryBtn.addEventListener('click', () => {
    fetchReleaseNotes(true);
});

searchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value.trim().toLowerCase();
    clearSearchBtn.style.display = searchQuery.length > 0 ? 'block' : 'none';
    filterAndRenderTimeline();
});

clearSearchBtn.addEventListener('click', () => {
    searchInput.value = '';
    searchQuery = '';
    clearSearchBtn.style.display = 'none';
    searchInput.focus();
    filterAndRenderTimeline();
});

tagFilters.forEach(btn => {
    btn.addEventListener('click', (e) => {
        tagFilters.forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        activeCategory = e.target.dataset.type;
        filterAndRenderTimeline();
    });
});

// Modal Close Triggers
closeModelBtn.addEventListener('click', closeComposer);
cancelTweetBtn.addEventListener('click', closeComposer);
tweetModal.addEventListener('click', (e) => {
    if (e.target === tweetModal) closeComposer();
});

// Textarea event listeners for real-time preview and char counting
tweetTextarea.addEventListener('input', () => {
    updateCharCount(tweetTextarea.value);
});

// Fetch Release Notes from Flask API
async function fetchReleaseNotes(forceRefresh = false) {
    showState('loading');
    refreshIcon.classList.add('spinning');
    
    try {
        const url = `/api/feed?refresh=${forceRefresh}`;
        const response = await fetch(url);
        const result = await response.json();
        
        if (result.success && result.data) {
            releaseNotesData = result.data;
            
            // Set Last Updated Time
            const now = new Date();
            const timeString = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            lastUpdatedText.innerText = `Refreshed at ${timeString}`;
            
            filterAndRenderTimeline();
        } else {
            throw new Error(result.error || "Failed parsing the XML feed");
        }
    } catch (err) {
        console.error("Error fetching release notes:", err);
        errorMessage.innerText = err.message || "Could not reach the Flask server.";
        showState('error');
    } finally {
        refreshIcon.classList.remove('spinning');
    }
}

// Show/Hide App Layout States
function showState(state) {
    loadingState.style.display = 'none';
    errorState.style.display = 'none';
    emptyState.style.display = 'none';
    timelineContainer.style.display = 'none';
    
    if (state === 'loading') {
        loadingState.style.display = 'flex';
    } else if (state === 'error') {
        errorState.style.display = 'flex';
    } else if (state === 'empty') {
        emptyState.style.display = 'flex';
    } else if (state === 'timeline') {
        timelineContainer.style.display = 'flex';
    }
}

// Filter and render timeline
function filterAndRenderTimeline() {
    timelineContainer.innerHTML = '';
    
    let hasVisibleEntries = false;
    
    releaseNotesData.forEach(entry => {
        // Filter the updates array inside the entry
        const filteredUpdates = entry.updates.filter(update => {
            // Category Match
            const categoryMatch = activeCategory === 'all' || 
                update.type.toLowerCase() === activeCategory.toLowerCase();
            
            // Search Match
            const searchMatch = !searchQuery || 
                update.text.toLowerCase().includes(searchQuery) ||
                update.type.toLowerCase().includes(searchQuery) ||
                entry.date.toLowerCase().includes(searchQuery);
                
            return categoryMatch && searchMatch;
        });
        
        if (filteredUpdates.length > 0) {
            hasVisibleEntries = true;
            
            // Create a timeline group for this date
            const timelineGroup = document.createElement('div');
            timelineGroup.className = 'timeline-group';
            
            // Create Date Header
            const dateHeader = document.createElement('div');
            dateHeader.className = 'timeline-date-header';
            dateHeader.innerText = entry.date;
            timelineGroup.appendChild(dateHeader);
            
            // Create Timeline Card for updates on this date
            const card = document.createElement('div');
            card.className = 'timeline-card';
            
            filteredUpdates.forEach(update => {
                const updateItem = document.createElement('div');
                updateItem.className = 'update-item';
                
                // Set Badge Style
                const typeClass = update.type.toLowerCase();
                const badgeClass = ['feature', 'announcement', 'issue', 'change', 'breaking'].includes(typeClass) 
                    ? typeClass 
                    : 'other';
                
                updateItem.innerHTML = `
                    <div class="update-item-header">
                        <span class="update-type-badge ${badgeClass}">${update.type}</span>
                    </div>
                    <div class="update-body">
                        ${update.html}
                    </div>
                    <div class="tweet-action-container">
                        <button class="btn-tweet-select" data-id="${update.id}">
                            <svg viewBox="0 0 24 24" width="14" height="14">
                                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                            </svg>
                            Tweet Update
                        </button>
                    </div>
                `;
                
                // Add select-and-tweet event listener
                const tweetBtn = updateItem.querySelector('.btn-tweet-select');
                tweetBtn.addEventListener('click', () => {
                    openComposer(entry.date, update);
                });
                
                card.appendChild(updateItem);
            });
            
            timelineGroup.appendChild(card);
            timelineContainer.appendChild(timelineGroup);
        }
    });
    
    if (hasVisibleEntries) {
        showState('timeline');
    } else {
        showState('empty');
    }
}

// Open Tweet Composer
function openComposer(date, update) {
    // Twitter links are automatically counted as 23 characters by Twitter.
    // The link size is 23 characters. Let's reserve 24 characters for safety.
    const linkPlaceholderLength = 24; 
    
    // Construct tweet text starting with prefix
    const prefix = `BigQuery ${update.type} (${date}): `;
    const suffix = `\n\nRead more: ${update.link}`;
    
    // Calculate space left for the body text
    const maxBodyLength = 280 - prefix.length - suffix.length;
    
    let bodyText = update.text;
    if (bodyText.length > maxBodyLength) {
        bodyText = bodyText.substring(0, maxBodyLength - 3) + '...';
    }
    
    const initialTweet = `${prefix}${bodyText}${suffix}`;
    
    tweetTextarea.value = initialTweet;
    updateCharCount(initialTweet);
    
    // Open Modal
    tweetModal.style.display = 'flex';
    document.body.style.overflow = 'hidden'; // Lock background scrolling
    
    // Focus textarea
    setTimeout(() => {
        tweetTextarea.focus();
        tweetTextarea.setSelectionRange(tweetTextarea.value.length, tweetTextarea.value.length);
    }, 100);
    
    // Hook Post button
    postTweetBtn.onclick = () => {
        publishTweet(tweetTextarea.value);
    };
}

// Close Tweet Composer
function closeComposer() {
    tweetModal.style.style = 'none';
    tweetModal.style.display = 'none';
    document.body.style.overflow = ''; // Restore scroll
}

// Update Character Count progress ring and preview
function updateCharCount(text) {
    const textLength = text.length;
    
    // Live Preview Rendering
    tweetPreviewText.innerText = text;
    
    // Render progress ring
    const percentage = Math.min(textLength / 280, 1);
    const offset = circleCircumference - (percentage * circleCircumference);
    charCountProgress.style.strokeDashoffset = offset;
    
    // Remaining count indicator
    const remaining = 280 - textLength;
    charCountText.innerText = remaining;
    
    // Coloring classes for states
    if (remaining < 0) {
        charCountProgress.className.baseVal = "char-count-progress error";
        charCountText.style.color = "var(--issue-color)";
        postTweetBtn.disabled = true;
        postTweetBtn.style.opacity = 0.5;
        postTweetBtn.style.cursor = 'not-allowed';
    } else if (remaining <= 20) {
        charCountProgress.className.baseVal = "char-count-progress warning";
        charCountText.style.color = "var(--announcement-color)";
        postTweetBtn.disabled = false;
        postTweetBtn.style.opacity = 1;
        postTweetBtn.style.cursor = 'pointer';
    } else {
        charCountProgress.className.baseVal = "char-count-progress";
        charCountText.style.color = "var(--text-secondary)";
        postTweetBtn.disabled = false;
        postTweetBtn.style.opacity = 1;
        postTweetBtn.style.cursor = 'pointer';
    }
}

// Trigger Web Intent to open Twitter
function publishTweet(text) {
    const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(twitterUrl, '_blank', 'noopener,noreferrer');
    
    closeComposer();
    showToast("Opening Twitter / X Web Intent...");
}

// Show Toast Alert
function showToast(message) {
    toastMessage.innerText = message;
    toast.style.display = 'flex';
    
    setTimeout(() => {
        toast.style.animation = 'fadeOut 0.3s forwards';
        setTimeout(() => {
            toast.style.display = 'none';
            toast.style.animation = '';
        }, 300);
    }, 3000);
}
