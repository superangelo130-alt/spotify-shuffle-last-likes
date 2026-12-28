(function likedLimitShuffle() {
    if (
        !Spicetify?.Player ||
        !Spicetify?.Platform?.LibraryAPI ||
        !Spicetify?.Platform?.History ||
        !Spicetify?.Topbar ||
        !Spicetify?.PopupModal
    ) {
        setTimeout(likedLimitShuffle, 300);
        return;
    }

    const STORAGE_KEY_START = "likedLimitShuffle_start";
    const STORAGE_KEY_END = "likedLimitShuffle_end";

    function getSavedLimits() {
        const start = Math.max(1, parseInt(localStorage.getItem(STORAGE_KEY_START), 10) || 1);
        const end = Math.max(start, parseInt(localStorage.getItem(STORAGE_KEY_END), 10) || 50);
        return { start, end };
    }

    function injectStyles() {
        document.getElementById("liked-limit-shuffle-styles")?.remove();
        const style = document.createElement("style");
        style.id = "liked-limit-shuffle-styles";
        style.textContent = `
            /* Force center alignment of the top bar button */
            .lls-topbar-btn {
                width: 60px !important;
                height: 36px !important;
                min-width: 60px !important;
                padding: 0 !important;
                margin: 0 !important;
                align-self: center !important;
                vertical-align: middle !important;
                position: relative !important;
                top: 2px !important;
                border-radius: 999px !important;
                background-color: rgba(29, 185, 84, 0.18) !important;
                border: 1.5px solid #1db954 !important;
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
                line-height: 0 !important;
                box-sizing: border-box !important;
                cursor: pointer !important;
                transition: transform 0.15s ease, background-color 0.15s ease !important;
            }
            .lls-topbar-btn > * {
                display: flex !important;
                align-items: center !important;
                justify-content: center !important;
                margin: 0 !important;
                padding: 0 !important;
                line-height: 0 !important;
            }
            .lls-topbar-btn:hover {
                background-color: rgba(29, 185, 84, 0.35) !important;
                transform: scale(1.06) !important;
            }
            .lls-topbar-btn svg {
                display: block !important;
                width: 36px !important;
                height: 20px !important;
            }

            /* Limit line in the Liked Songs list */
            .lls-limit-end {
                border-bottom: 2px solid #1db954 !important;
                box-shadow: inset 0 -2px 0 0 #1db954 !important;
                position: relative !important;
                overflow: visible !important;
            }
            .lls-limit-start {
                border-top: 2px dashed rgba(29, 185, 84, 0.9) !important;
            }

            /* Badge on the limit line */
            .lls-limit-badge {
                position: absolute;
                right: 16px;
                bottom: -10px;
                z-index: 999;
                background: #1db954;
                color: #000;
                font-size: 10px;
                font-weight: 800;
                letter-spacing: 0.4px;
                padding: 2px 8px;
                border-radius: 999px;
                cursor: pointer;
                box-shadow: 0 2px 6px rgba(0, 0, 0, 0.5);
                user-select: none;
                line-height: 1.4;
                transition: transform 0.12s ease, background-color 0.12s ease;
            }
            .lls-limit-badge:hover {
                transform: scale(1.05);
                background: #1ed760;
            }

            /* "Set limit here" button shown on hover only in the main area */
            .lls-set-limit-btn {
                position: absolute;
                right: 130px;
                top: 50%;
                transform: translateY(-50%);
                opacity: 0;
                pointer-events: none;
                z-index: 998;
                background: rgba(18, 18, 18, 0.9);
                color: #1db954;
                border: 1px solid #1db954;
                border-radius: 999px;
                padding: 3px 10px;
                font-size: 11px;
                font-weight: 700;
                cursor: pointer;
                transition: opacity 0.15s ease, background-color 0.15s ease;
            }
            .main-view-container [role="row"][aria-rowindex]:hover .lls-set-limit-btn,
            main [role="row"][aria-rowindex]:hover .lls-set-limit-btn {
                opacity: 1;
                pointer-events: auto;
            }
            .lls-set-limit-btn:hover {
                background: #1db954;
                color: #000;
            }
            /* Always hide in the sidebar */
            [data-testid="left-sidebar"] .lls-set-limit-btn,
            #Desktop_LeftSidebar_Id .lls-set-limit-btn {
                display: none !important;
            }
        `;
        document.head.appendChild(style);
    }

    function shuffle(array) {
        const arr = [...array];
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    }

    async function clearCurrentQueue() {
        if (Spicetify.Platform?.PlayerAPI?.clearQueue) {
            await Spicetify.Platform.PlayerAPI.clearQueue();
        } else if (Spicetify.Platform?.PlayerAPI?.setQueue) {
            await Spicetify.Platform.PlayerAPI.setQueue({
                nextTracks: [],
                prevTracks: [],
                queueRevision: Spicetify.Queue?.queueRevision || 0,
            });
        }
    }

    async function playRandomLiked(start, end) {
        try {
            const validStart = Math.max(1, parseInt(start, 10) || 1);
            const validEnd = Math.max(validStart, Math.min(parseInt(end, 10) || 50, validStart + 299));
            const totalToFetch = validEnd - validStart + 1;
            let offset = validStart - 1;
            let allItems = [];

            localStorage.setItem(STORAGE_KEY_START, validStart);
            localStorage.setItem(STORAGE_KEY_END, validEnd);
            updateLimiterUI();

            while (allItems.length < totalToFetch) {
                const batchSize = Math.min(50, totalToFetch - allItems.length);
                const res = await Spicetify.Platform.LibraryAPI.getTracks({
                    limit: batchSize,
                    offset: offset,
                });

                const items = res?.items || [];
                if (!items.length) break;

                allItems.push(...items);
                offset += items.length;

                if (items.length < batchSize) break;
            }

            if (!allItems.length) {
                Spicetify.showNotification("No tracks found in this range!", true);
                return;
            }

            const rawUris = allItems
                .map(item => item.uri || item.track?.uri)
                .filter(Boolean);

            if (!rawUris.length) {
                Spicetify.showNotification("Unrecognized track format!", true);
                return;
            }

            const uris = shuffle(rawUris);

            if (Spicetify.Player.getShuffle()) {
                Spicetify.Player.toggleShuffle();
            }

            await clearCurrentQueue();
            await Spicetify.Player.playUri(uris[0]);

            setTimeout(async () => {
                try {
                    await clearCurrentQueue();

                    const rest = uris.slice(1).map(uri => ({ uri }));
                    const chunkSize = 25;

                    for (let i = 0; i < rest.length; i += chunkSize) {
                        const chunk = rest.slice(i, i + chunkSize);
                        await Spicetify.addToQueue(chunk);
                        await new Promise(r => setTimeout(r, 100));
                    }

                    Spicetify.showNotification(`Shuffle started: tracks ${validStart}–${validEnd} (${uris.length} tracks)`);
                } catch (e) {
                    console.error("Queue creation error:", e);
                    Spicetify.showNotification("Error creating the queue.", true);
                }
            }, 600);
        } catch (err) {
            console.error("likedLimitShuffle error:", err);
            Spicetify.showNotification("Error loading tracks.", true);
        }
    }

    function getRowTrackNumber(row) {
        const ariaIdx = parseInt(row.getAttribute("aria-rowindex"), 10)
            || parseInt(row.parentElement?.getAttribute?.("aria-rowindex"), 10);
        if (!isNaN(ariaIdx) && ariaIdx > 1) {
            return ariaIdx - 1;
        }
        const indexCell = row.querySelector('[aria-colindex="1"]');
        if (indexCell) {
            const num = parseInt(indexCell.textContent.trim(), 10);
            if (!isNaN(num) && num > 0) return num;
        }
        return null;
    }

    function clearRowDecorations(row) {
        row.classList.remove("lls-limit-end", "lls-limit-start");
        row.querySelector(".lls-limit-badge")?.remove();
        row.querySelector(".lls-set-limit-btn")?.remove();
    }

    function updateLimiterUI() {
        const pathname = Spicetify.Platform.History.location.pathname || "";
        const isLikedPage = pathname.includes("/collection/tracks");

            // Remove any decorations that ended up in the sidebar
        document
            .querySelectorAll('[data-testid="left-sidebar"] .lls-set-limit-btn, #Desktop_LeftSidebar_Id .lls-set-limit-btn, [data-testid="left-sidebar"] .lls-limit-badge, #Desktop_LeftSidebar_Id .lls-limit-badge')
            .forEach(el => el.remove());

        const mainArea = document.querySelector(".main-view-container") || document.querySelector("main");
        if (!mainArea) return;

        const rows = Array.from(mainArea.querySelectorAll('[role="row"][aria-rowindex]')).filter(
            row => !row.closest('[data-testid="left-sidebar"], #Desktop_LeftSidebar_Id')
        );

        if (!isLikedPage) {
            rows.forEach(clearRowDecorations);
            return;
        }

        const { start, end } = getSavedLimits();

        rows.forEach(row => {
            const num = getRowTrackNumber(row);
            if (!num) return;

            row.style.position = "relative";

            // "Set limit here" button on hover
            let setBtn = row.querySelector(".lls-set-limit-btn");
            if (!setBtn) {
                setBtn = document.createElement("button");
                setBtn.className = "lls-set-limit-btn";
                setBtn.textContent = "Set limit here";
                setBtn.title = "Set this track as the shuffle limit";
                row.appendChild(setBtn);
            }
            setBtn.onclick = (e) => {
                e.stopPropagation();
                const currentStart = getSavedLimits().start;
                const newStart = num < currentStart ? 1 : currentStart;
                const clampedEnd = Math.min(num, newStart + 299);
                localStorage.setItem(STORAGE_KEY_START, newStart);
                localStorage.setItem(STORAGE_KEY_END, clampedEnd);
                updateLimiterUI();
                Spicetify.showNotification(`Limit set: tracks ${newStart}–${clampedEnd}`);
            };

            // Dashed start line (when start > 1)
            if (start > 1 && num === start) {
                row.classList.add("lls-limit-start");
            } else {
                row.classList.remove("lls-limit-start");
            }

            // Solid end line and clickable badge
            let badge = row.querySelector(".lls-limit-badge");
            if (num === end) {
                row.classList.add("lls-limit-end");
                if (!badge) {
                    badge = document.createElement("div");
                    badge.className = "lls-limit-badge";
                    badge.title = "Click to shuffle this range";
                    row.appendChild(badge);
                }
                badge.textContent = `SHUFFLE ${start}–${end}`;
                badge.onclick = (e) => {
                    e.stopPropagation();
                    playRandomLiked(start, end);
                };
            } else {
                row.classList.remove("lls-limit-end");
                badge?.remove();
            }
        });
    }

    injectStyles();

    const heartShuffleIcon = `
        <svg viewBox="0 0 44 24" width="36" height="20" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M11 20C11 20 3 14.9 3 9.2C3 6.5 5.1 4.4 7.7 4.4C9.2 4.4 10.4 5.2 11 6.3C11.6 5.2 12.8 4.4 14.3 4.4C16.9 4.4 19 6.5 19 9.2C19 14.9 11 20 11 20Z" fill="#1db954"/>
            <path d="M24 7H27.2L35.2 17H39" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M37 14.5L39.5 17L37 19.5" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M24 17H27.2L29.9 13.6" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M32.5 10.4L35.2 7H39" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M37 4.5L39.5 7L37 9.5" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
    `;

    const topbarBtn = new Spicetify.Topbar.Button(
        "Shuffle Top Liked Songs",
        heartShuffleIcon,
        () => {
            const { start: savedStart, end: savedEnd } = getSavedLimits();

            const container = document.createElement("div");
            container.style.display = "flex";
            container.style.flexDirection = "column";
            container.style.gap = "14px";

            container.innerHTML = `
                <div>
                    <div style="font-size: 13px; color: #b3b3b3; margin-bottom: 8px;">Quick presets (starting from track 1)</div>
                    <div style="display: flex; gap: 8px;">
                        <button class="liked-preset-btn" data-end="20" style="flex: 1; padding: 8px; border-radius: 16px; border: 1px solid #555; background: #282828; color: #fff; font-weight: bold; cursor: pointer;">20</button>
                        <button class="liked-preset-btn" data-end="50" style="flex: 1; padding: 8px; border-radius: 16px; border: 1px solid #555; background: #282828; color: #fff; font-weight: bold; cursor: pointer;">50</button>
                        <button class="liked-preset-btn" data-end="100" style="flex: 1; padding: 8px; border-radius: 16px; border: 1px solid #555; background: #282828; color: #fff; font-weight: bold; cursor: pointer;">100</button>
                        <button class="liked-preset-btn" data-end="300" style="flex: 1; padding: 8px; border-radius: 16px; border: 1px solid #555; background: #282828; color: #fff; font-weight: bold; cursor: pointer;">300</button>
                    </div>
                </div>

                <div style="height: 1px; background: #333;"></div>

                <div style="display: flex; gap: 10px;">
                    <div style="flex: 1; display: flex; flex-direction: column; gap: 6px;">
                        <label style="font-size: 13px;">From track</label>
                        <input id="liked-start-input" type="number" min="1" value="${savedStart}"
                            style="padding: 8px; border-radius: 4px; border: 1px solid #555; background: #222; color: #fff;" />
                    </div>
                    <div style="flex: 1; display: flex; flex-direction: column; gap: 6px;">
                        <label style="font-size: 13px;">To track (max +300)</label>
                        <input id="liked-end-input" type="number" min="1" value="${savedEnd}"
                            style="padding: 8px; border-radius: 4px; border: 1px solid #555; background: #222; color: #fff;" />
                    </div>
                </div>

                <button id="liked-limit-btn"
                    style="padding: 10px; border-radius: 20px; border: none; background: #1db954; color: #000; font-weight: bold; cursor: pointer;">
                    Start Shuffle
                </button>
            `;

            Spicetify.PopupModal.display({
                title: "Shuffle Top Liked Songs",
                content: container,
            });

            container.querySelectorAll(".liked-preset-btn").forEach(btn => {
                btn.onclick = () => {
                    const end = parseInt(btn.getAttribute("data-end"), 10);
                    Spicetify.PopupModal.hide();
                    playRandomLiked(1, end);
                };
            });

            container.querySelector("#liked-limit-btn").onclick = () => {
                const start = parseInt(container.querySelector("#liked-start-input").value, 10) || 1;
                const end = parseInt(container.querySelector("#liked-end-input").value, 10) || 50;
                Spicetify.PopupModal.hide();
                playRandomLiked(start, end);
            };
        }
    );

    if (topbarBtn?.element) {
        topbarBtn.element.classList.add("lls-topbar-btn");
    }

    let updateScheduled = false;
    const observer = new MutationObserver(() => {
        if (updateScheduled) return;
        updateScheduled = true;
        requestAnimationFrame(() => {
            updateScheduled = false;
            updateLimiterUI();
        });
    });

    observer.observe(document.body, { childList: true, subtree: true });

    Spicetify.Platform.History.listen(() => {
        setTimeout(updateLimiterUI, 250);
    });

    setInterval(updateLimiterUI, 1000);

    updateLimiterUI();
})();
