const express = require('express');
const router = express.Router();

router.get("/home", (req, res, next) => {
    const siteQuery = "SELECT name, description FROM siteSettings LIMIT 1";
    const eventsQuery = `
        SELECT * FROM events 
        WHERE status = 'published' 
        ORDER BY published_at ASC
    `;

    global.db.get(siteQuery, (err, siteRow) => {
        if (err) return next(err);

        global.db.all(eventsQuery, [], (err2, events) => {
            if (err2) return next(err2);

            res.render("attendeeHome.ejs", {
                site: siteRow,
                events
            });
        });
    });
});


/**
 * @desc Display single event for attendee to view and book
 */
router.get("/event/:eventId", (req, res, next) => {
    const eventId = req.params.eventId;

    const eventQuery = "SELECT * FROM events WHERE id = ? AND status = 'published'";
    const slotsQuery = "SELECT * FROM slots WHERE event_id = ?";

    // Step 1: Get the event details
    global.db.get(eventQuery, [eventId], (err, eventRow) => {
        if (err) return next(err);
        if (!eventRow) return res.status(404).send("Event not found");

        // Step 2: Get the slot types (member and public)
        global.db.all(slotsQuery, [eventId], (err2, slots) => {
            if (err2) return next(err2);

            const slotInfo = {};
            slots.forEach(slot => {
                slotInfo[slot.type] = slot;
            });

            res.render("attendeeEvent.ejs", {
                event: eventRow,
                slots: slotInfo
            });
        });
    });
});

/**
 * @desc Handle ticket booking by attendee
 */
router.post("/event/:eventId/book", (req, res, next) => {
    const eventId = req.params.eventId;
    const { attendeeName, memberQty = 0, publicQty = 0 } = req.body;

    const memberQuantity = parseInt(memberQty) || 0;
    const publicQuantity = parseInt(publicQty) || 0;

    if (!attendeeName || (memberQuantity === 0 && publicQuantity === 0)) {
        return res.status(400).send("Name and at least one ticket quantity required.");
    }

    const getSlotsQuery = "SELECT * FROM slots WHERE event_id = ?";
    global.db.all(getSlotsQuery, [eventId], (err, slots) => {
        if (err) return next(err);

        const memberSlot = slots.find(s => s.type === "member");
        const publicSlot = slots.find(s => s.type === "public");

        // Validate available quantity
        if (
            (memberSlot && memberQuantity > memberSlot.remaining_quantity) ||
            (publicSlot && publicQuantity > publicSlot.remaining_quantity)
        ) {
            return res.status(400).send("Requested quantity exceeds available tickets.");
        }

        // Begin DB transaction-like updates
        const insertBookingQuery = `
            INSERT INTO bookings (event_id, attendee_name, member_quantity, public_quantity)
            VALUES (?, ?, ?, ?)
        `;

        global.db.run(
            insertBookingQuery,
            [eventId, attendeeName, memberQuantity, publicQuantity],
            function (err2) {
                if (err2) return next(err2);

                // Update slots
                const updates = [];

                if (memberSlot && memberQuantity > 0) {
                    updates.push({
                        query: `UPDATE slots SET remaining_quantity = remaining_quantity - ? WHERE id = ?`,
                        params: [memberQuantity, memberSlot.id]
                    });
                }

                if (publicSlot && publicQuantity > 0) {
                    updates.push({
                        query: `UPDATE slots SET remaining_quantity = remaining_quantity - ? WHERE id = ?`,
                        params: [publicQuantity, publicSlot.id]
                    });
                }

                let completed = 0;
                updates.forEach(update => {
                    global.db.run(update.query, update.params, err3 => {
                        if (err3) return next(err3);
                        completed++;
                        if (completed === updates.length) {
                            res.redirect("/attendee/home");
                        }
                    });
                });

                if (updates.length === 0) {
                    // No updates needed
                    res.redirect("/attendee/home");
                }
            }
        );
    });
});




module.exports = router;