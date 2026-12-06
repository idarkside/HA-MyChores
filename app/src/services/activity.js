// Activity feed for the admin overview.

// Never throws: activity is a nice-to-have and must not fail the request it describes.
async function logActivity(query, { userId = null, kind, text }) {
  try {
    await query("INSERT INTO ActivityLog (user_id, kind, text) VALUES (?, ?, ?)", [userId, kind, String(text).slice(0, 255)]);
  } catch (error) {
    console.error("Could not write activity:", error.message);
  }
}

// verb defaults to ticked / unticked from the chore's state.
async function logChoreActivity(query, userChoreId, kind, verb) {
  try {
    const [rows] = await query(
      `SELECT uc.user_id, uc.is_done, u.name, c.chore_name
       FROM UserChores uc JOIN Users u ON u.user_id = uc.user_id JOIN Chores c ON c.chore_id = uc.chore_id
       WHERE uc.user_chore_id = ?`,
      [userChoreId]
    );
    const r = rows[0];
    if (!r) return;
    const v = verb || (Number(r.is_done) ? "ticked" : "unticked");
    await logActivity(query, { userId: r.user_id, kind: verb ? kind : (Number(r.is_done) ? "ticked" : "unticked"), text: `${r.name} · ${v} ${r.chore_name}` });
  } catch (error) {
    console.error("Could not write chore activity:", error.message);
  }
}

async function logUserActivity(query, userId, kind, what) {
  try {
    const [rows] = await query("SELECT name FROM Users WHERE user_id = ?", [userId]);
    await logActivity(query, { userId, kind, text: `${rows[0]?.name ?? "User " + userId} · ${what}` });
  } catch (error) {
    console.error("Could not write user activity:", error.message);
  }
}

module.exports = { logActivity, logChoreActivity, logUserActivity };
