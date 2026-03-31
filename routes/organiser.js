const express = require('express');
const router = express.Router();



/**
 * @desc Display organiser home page with site settings + events
 */
router.get("/home", (req, res, next) => {
    const siteQuery = "SELECT name, description FROM siteSettings LIMIT 1";
    const eventsQuery = "SELECT * FROM events ORDER BY created_at DESC";
    const slotsQuery = "SELECT * FROM slots";

    // Step 1: Get site settings
    global.db.get(siteQuery, (err, siteRow) => {
        if (err) return next(err);

        // Step 2: Get all events
        global.db.all(eventsQuery, [], (err2, events) => {
            if (err2) return next(err2);

            // Step 3: Get all slots
            global.db.all(slotsQuery, [], (err3, slots) => {
                if (err3) return next(err3);

                // Step 4: Add member/public slot info to each event
                const eventsWithSlots = events.map(event => {
                    const member = slots.find(s => s.event_id === event.id && s.type === "member");
                    const pub = slots.find(s => s.event_id === event.id && s.type === "public");

                    return {
                        ...event,
                        memberSlots: member ? member.remaining_quantity : 0,
                        publicSlots: pub ? pub.remaining_quantity : 0
                    };
                });

                // Step 5: Split into draft and published
                const draftEvents = eventsWithSlots.filter(e => e.status === "draft");
                const publishedEvents = eventsWithSlots.filter(e => e.status === "published");

                // Step 6: Render home.ejs
                res.render("home.ejs", {
                    site: siteRow,
                    draftEvents,
                    publishedEvents
                });
            });
        });
    });
});






/**
 * @desc Display the site settings form with current values
 */
router.get("/settings", (req, res, next) => {
    const query = "SELECT id, name, description FROM siteSettings LIMIT 1";

    global.db.get(query, (err, row) => {
        if (err) {
            next(err); // pass to error handler
        } else {
            res.render("siteSettings", { site: row });
        }
    });
});


/**
 * @desc Handle form submission to update site settings
 */
router.post("/settings", (req, res, next) => {
    const { id, name, description } = req.body;

    const query = "UPDATE siteSettings SET name = ?, description = ? WHERE id = ?";
    const params = [name, description, id];

    global.db.run(query, params, function (err) {
        if (err) {
            next(err); // pass to error handler
        } else {
            res.redirect("/organiser/home");
        }
    });
});

/**
 * @desc Display the event creation form (empty inputs)
 */
router.get("/create-event", (req, res, next) => {
    const emptyEvent = {
        title: "",
        description: "",
        memberRemaining: "",
        memberPrice: "",
        publicRemaining: "",
        publicPrice: ""
    };

    res.render("createEventForm.ejs", { event: emptyEvent });
});


/**
 * @desc Handle submission of new event + slots and save as draft
 */
router.post("/create-event", (req, res, next) => {
    const {
        title,
        description,
        memberRemaining,
        memberPrice,
        publicRemaining,
        publicPrice
    } = req.body;

    const organiserId = 1; // TEMP: Use session later

    const insertEventQuery = `
        INSERT INTO events (organiser_id, title, description, status)
        VALUES (?, ?, ?, 'draft')
    `;

    global.db.run(insertEventQuery, [organiserId, title, description], function (err) {
        if (err) return next(err);

        const eventId = this.lastID;

        const insertSlotsQuery = `
            INSERT INTO slots (event_id, type, price, remaining_quantity)
            VALUES 
                (?, 'member', ?, ?),
                (?, 'public', ?, ?)
        `;

        const params = [
            eventId, memberPrice || null, parseInt(memberRemaining || 0),
            eventId, publicPrice || null, parseInt(publicRemaining || 0)
        ];

        console.log("Inserting slots with params:", params);
    global.db.run(insertSlotsQuery, params, function (err2) {
            if (err2) return next(err2);

            res.redirect("/organiser/home");
        });
    });
});


/**
 * @desc Publish a draft event (sets status to 'published' and adds timestamp)
 */
router.post("/publish-event/:id", (req, res, next) => {
    const eventId = req.params.id;
    const query = `UPDATE events SET status = 'published', published_at = datetime('now') WHERE id = ?`;

    global.db.run(query, [eventId], function (err) {
        if (err) return next(err);
        res.redirect("/organiser/home");
    });
});

/**
 * @desc Delete an event and its slots (both draft and published)
 */
router.post("/delete-event/:id", (req, res, next) => {
    const eventId = req.params.id;

    const deleteSlots = `DELETE FROM slots WHERE event_id = ?`;
    const deleteEvent = `DELETE FROM events WHERE id = ?`;

    global.db.run(deleteSlots, [eventId], function (err1) {
        if (err1) return next(err1);

        global.db.run(deleteEvent, [eventId], function (err2) {
            if (err2) return next(err2);
            res.redirect("/organiser/home");
        });
    });
});



module.exports = router;