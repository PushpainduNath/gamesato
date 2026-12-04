import json

def sql_str(s: str) -> str:
    if s is None:
        return "NULL"
    return "'" + str(s).replace("'", "''") + "'"

def main():
    with open('/tmp/curated_200_db_updates.json', 'r', encoding='utf-8') as f:
        items = json.load(f)

    assert len(items) == 200, f"Expected 200 items, got {len(items)}"

    lines = []
    lines.append("BEGIN;")
    lines.append("")
    # 1. Draft all games first
    lines.append("UPDATE games SET status = 'draft', updated_at = CURRENT_TIMESTAMP;")
    lines.append("")

    # 2. Publish and enrich exact 200 curated games
    for g in items:
        q = (
            f"UPDATE games SET "
            f"status = 'published', "
            f"title = {sql_str(g['title'])}, "
            f"description = {sql_str(g['description'])}, "
            f"how_to_play = {sql_str(g['how_to_play'])}, "
            f"meta_title = {sql_str(g['meta_title'])}, "
            f"meta_description = {sql_str(g['meta_description'])}, "
            f"meta_tags = {sql_str(g['meta_tags'])}, "
            f"target_device = {sql_str(g['target_device'])}, "
            f"orientation = {sql_str(g['orientation'])}, "
            f"updated_at = CURRENT_TIMESTAMP "
            f"WHERE id = {sql_str(g['id'])}::uuid;"
        )
        lines.append(q)

    lines.append("")
    # 3. Clean & enrich categories table (6 active categories published, 3 empty drafted)
    cat_seo = {
        'arcade': (
            'Free Online Arcade Games - Play Instant HTML5 Classics | Gamesato',
            'Play the top 40 curated arcade browser games on Gamesato. Enjoy endless runners, clickers, physics tosses, and reflex challenges free on mobile and PC.',
            'arcade games, free arcade games, online arcade games, browser arcade, instant play arcade games, gamesato',
            '<h2>Best Free Online Arcade Games on Gamesato</h2><p>Dive into Gamesato\'s hand-picked collection of the <strong>top 40 arcade browser games</strong>. From viral endless runners like Subway Surfers and Banana Kong to fast physics hits like Bouncemasters and Ball Blast, every game launches instantaneously in HTML5 with zero downloads.</p><p>Whether you enjoy quick five-minute score chases on mobile or keyboard precision on desktop, our arcade catalog is curated strictly for smooth 60 FPS performance and pure gameplay fun.</p>'
        ),
        'puzzle': (
            'Free Online Puzzle Games - Brain Teasers & Logic | Gamesato',
            'Challenge your mind with our top 40 curated puzzle games on Gamesato. Play color sorting, 2048 merges, Mahjong, Solitaire, and Angry Birds 2 free online.',
            'puzzle games, free puzzle games, online brain teasers, color sort puzzle, 2048 games, solitaire online, gamesato',
            '<h2>Curated Free Online Puzzle Games on Gamesato</h2><p>Sharpen your logic and pattern-recognition skills with Gamesato\'s <strong>top 40 puzzle games</strong>. Featuring beloved hits like Angry Birds 2, Solitaire 2048, Number Snake, Water Sort puzzles, and Mahjong matching, every stage is crafted for distraction-free focus.</p><p>Play natively on your smartphone, tablet, Chromebook, or desktop browser—no app installations or subscriptions needed.</p>'
        ),
        'action': (
            'Free Online Action Games - Shooters, Strategy & Combat | Gamesato',
            'Play the top 30 curated action games free online on Gamesato. Enjoy tactical Stick War battles, sniper missions, and arcade shooters instantly in browser.',
            'action games, free action games, online shooting games, strategy defense games, browser action, gamesato',
            '<h2>High-Impact Free Online Action Games on Gamesato</h2><p>Test your reflexes and tactical timing across Gamesato\'s <strong>top 30 curated action games</strong>. Command armies in Stick War, execute clean trick shots in Johnny Trigger, or hold defensive lines against escalating waves directly in your browser.</p><p>Engineered for ultra-low latency with responsive mouse, keyboard, and touchscreen controls across all devices.</p>'
        ),
        'adventure': (
            'Free Online Adventure Games - Platformers & Quests | Gamesato',
            'Explore the top 30 curated adventure games on Gamesato. Play Bounce Tales, Seashine, survival quests, and platformer journeys free in your browser.',
            'adventure games, free adventure games, online platformer games, browser quests, instant play adventure, gamesato',
            '<h2>Play Curated Free Adventure Games on Gamesato</h2><p>Embark on memorable journeys across Gamesato\'s <strong>top 30 adventure games</strong>. Roll through nostalgic physics worlds in Bounce Tales, guide luminescent creatures in Seashine, or explore clever escape challenges without waiting on downloads.</p><p>Every adventure title runs seamlessly via modern HTML5 & WebGL technology on both mobile and desktop screens.</p>'
        ),
        'racing': (
            'Free Online Racing Games - Drift, Stunts & Driving | Gamesato',
            'Race the top 30 curated car, bike, and truck games free on Gamesato. Play Bike Up, Car Eats Car 3D, stunt ramps, and drift simulators instantly online.',
            'racing games, free racing games, online car games, drift games, bike stunt games, driving simulator, gamesato',
            '<h2>Top Free Online Racing & Driving Games on Gamesato</h2><p>Hit the throttle across Gamesato\'s <strong>top 30 racing and driving games</strong>. Pull off steep hill climbs in Bike Up, conquer mega ramp stunts, master precision parking bays, and slide around neon corners in responsive 3D racers.</p><p>Zero large downloads—just instant browser horsepower with full keyboard and mobile touch support.</p>'
        ),
        'sport': (
            'Free Online Sports Games - Soccer, Basketball & Bike | Gamesato',
            'Play the top 30 curated sports browser games on Gamesato. Compete in Mountain Bike Xtreme, Hoop World, football cups, and 8-ball pool free online.',
            'sport games, free sports games, online soccer games, basketball browser games, billiard online, gamesato',
            '<h2>Competitive Free Online Sports Games on Gamesato</h2><p>Step onto the pitch, court, and trail with Gamesato\'s <strong>top 30 sports games</strong>. Flip through downhill trails in Mountain Bike Xtreme, sink trick dunks in Hoop World, or challenge crisp pool physics anytime directly in your web browser.</p><p>100% free to play across iPhone, Android, Mac, Windows PC, and Chromebook.</p>'
        ),
    }

    for slug, (mt, md, mtags, content) in cat_seo.items():
        lines.append(
            f"UPDATE categories SET status = 'published', meta_title = {sql_str(mt)}, "
            f"meta_description = {sql_str(md)}, meta_tags = {sql_str(mtags)}, "
            f"content = {sql_str(content)}, updated_at = CURRENT_TIMESTAMP "
            f"WHERE LOWER(slug) = {sql_str(slug)};"
        )

    lines.append("UPDATE categories SET status = 'draft', updated_at = CURRENT_TIMESTAMP WHERE LOWER(slug) IN ('logic', 'number', 'board');")
    lines.append("")

    # 4. Clean static_pages faq (remove "thousands" & "unblocked")
    clean_faq = json.dumps([
        {
            "question": "What is Gamesato?",
            "answer": "Gamesato is a curated online gaming platform featuring 200 hand-picked free HTML5 and WebGL games. From arcade runners and brain puzzles to racing stunts and sports tournaments, every title runs instantly in your browser without downloads."
        },
        {
            "question": "Are all games on Gamesato completely free?",
            "answer": "Yes, 100%! Every game on Gamesato is completely free to play with no paywalls, subscriptions, or hidden fees. Just open your browser, click Play, and enjoy."
        },
        {
            "question": "Do I need to download or install anything to play?",
            "answer": "No downloads, installations, or browser plugins are required. All games run natively via modern HTML5 technology on PC, Mac, Chromebook, iPhone, iPad, and Android."
        },
        {
            "question": "Can I play Gamesato games on mobile phones and tablets?",
            "answer": "Absolutely. Gamesato is built to be fully responsive, adapting touch controls for smartphones and tablets as well as crisp keyboard and mouse inputs for desktops."
        },
        {
            "question": "How do I save my favorite games?",
            "answer": "Click the Like/Heart button while playing any game to save it to your Favorites list in the sidebar. Your favorites and recent play history stay saved automatically."
        },
        {
            "question": "Are Gamesato games fast-loading for quick breaks?",
            "answer": "Yes! Gamesato serves lightweight HTTPS web games engineered for rapid loading and smooth frame rates during quick study breaks or leisure downtime."
        },
        {
            "question": "How often is the catalog reviewed?",
            "answer": "Our curation team regularly reviews game performance, updates gameplay instructions, and maintains quality standards across all categories."
        }
    ])
    lines.append(f"UPDATE static_pages SET content = {sql_str(clean_faq)}, updated_at = CURRENT_TIMESTAMP WHERE slug = 'faq';")

    # 5. Clean blogs outdated counts and dead internal game links
    lines.append("""
UPDATE blogs SET
  excerpt = REPLACE(REPLACE(excerpt, '2,000+ browser games', '200+ curated browser games'), '2,000+ free online games', '200+ curated free online games'),
  content = REPLACE(
    REPLACE(
      REPLACE(
        REPLACE(content, '2,000+ free online games', '200+ curated free online games'),
        '2,000 free games', '200 curated games'
      ),
      'thousands of games across multiple categories', 'hundreds of curated levels across six core categories'
    ),
    'unblocked', 'instant-play'
  ),
  updated_at = CURRENT_TIMESTAMP
WHERE slug = 'free-online-games';
""")

    lines.append("""
UPDATE blogs SET
  content = REPLACE(content, '<a href="/games/head-soccer-2026">Head Soccer 2026</a>', '<a href="/games/rolling-football">Rolling Football</a>'),
  updated_at = CURRENT_TIMESTAMP
WHERE content LIKE '%head-soccer-2026%';

UPDATE blogs SET
  content = REPLACE(content, '<a href="/games/cut-the-candy">Cut The Candy</a>', '<a href="/games/sand-blocks">Sand Blocks</a>'),
  updated_at = CURRENT_TIMESTAMP
WHERE content LIKE '%cut-the-candy%';

UPDATE blogs SET
  content = REPLACE(content, '<a href="/games/subway-riders">Subway Riders</a>', '<a href="/games/subway-surfers">Subway Surfers</a>'),
  updated_at = CURRENT_TIMESTAMP
WHERE content LIKE '%subway-riders%';
""")

    lines.append("COMMIT;")

    out_sql = '/tmp/gamesato_200_migration.sql'
    with open(out_sql, 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines))
    print(f"Generated SQL migration: {out_sql} ({len(lines)} statements)")

if __name__ == '__main__':
    main()
