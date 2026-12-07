
// app.js

// IMPORT MODULES
require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");

const SwimmingGoal = require("./models/swimmingGoal");
const Training = require("./models/training");

// CONFIGURE EXPRESS AND EJS
const app = express();
const port = 3000;

app.set("view engine", "ejs");

// MIDDLEWARE
app.use(express.static("public")); // allow application to access style.css and script.js in public folder
app.use(express.urlencoded({ extended: true })); // allow application to get data from a submitted form

// HOME ROUTE
app.get("/", async (req, res) => {
    try {
        // Retrieve the current goal
        const goal = await SwimmingGoal.findOne().sort({ createdAt: -1 });

        let sessions = [];

        // Only retrieve sessions if a goal exists
        if (goal) {
            sessions = await Training.find({
                sessionDate: {
                    $gte: goal.startDate, // has to be greater than or equal to the start date of the goal
                    $lte: goal.endDate // has to be less than or equal to the end date of the goal
                }
            }).sort({ sessionDate: 1 });
        }

        // Calculate total distance
        const totalDistance = sessions.reduce((total, session) => {
            return total + session.distance;
        }, 0);

        // Calculate total training sessions
        const totalSessions = sessions.length;

        // Calculate remaining distance
        const targetDistance = goal ? goal.targetDistance : 0;

        const remainingDistance = Math.max(
            targetDistance - totalDistance,
            0
        );

        // Calculate goal completion percentage
        const completionPercentage = targetDistance > 0
            ? Math.min((totalDistance / targetDistance) * 100, 100)
            : 0;

        // Count sessions by training level
        const levelCounts = {
            A0: 0,
            A1: 0,
            A2: 0,
            A3: 0
        };

        sessions.forEach((session) => {
            levelCounts[session.level]++;
        });

        // Render dashboard
        res.render("index", {
            title: "Dashboard",
            goal,
            sessions,
            totalDistance,
            totalSessions,
            targetDistance,
            remainingDistance,
            completionPercentage,
            levelCounts
        });

    } catch (error) {
        console.log(error);
        res.status(500).send("Could not fetch dashboard data");
    }
});

// RESTART TRAINING PROGRESS
app.post("/restart", async (req, res) => {
    try {
        // Delete all current goals
        await SwimmingGoal.deleteMany({});

        // Return to the dashboard
        res.redirect("/");

    } catch (error) {
        console.log(error);
        res.status(500).send("Could not restart training progress");
    }
});

// CONNECT TO MONGODB ATLAS
const dbURI = process.env.MONGODB_URI;

mongoose.connect(dbURI)
    .then(() => {
        console.log("Connected to MongoDB");

        app.listen(port, () => {
            console.log(`Server running on port ${port}`);
        });
    })
    .catch((error) => console.log(error));

