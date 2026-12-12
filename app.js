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

// DASHBOARD ROUTE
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


// ########################################### TRAINING ROUTES ###########################################

// ##### POST #####
//Create a new training session
app.post("/training-form", (req, res) => {
    //Get the data from the form
    const training = new Training({ // Create a new instance of the Training model and get the data from the form submission
        sessionDate: req.body.sessionDate,
        distance: req.body.distance,
        durationMinutes: req.body.durationMinutes,
        level: req.body.level,
        goal: req.body.goalId || null // Get the goal from the form submission to associate the training session with a specific swimming goal, or set it to null if no goal is selected
    });
    // Save the new training session to the database
    training.save()
        .then((result) => res.redirect("/training")) 
        .catch((error) => { 
            console.log(error);
            res.status(500).send("Could not save training session");
        });
});

//Edit a training session
app.post("/training/:id/edit", (req, res) => {
    Training.findByIdAndUpdate(req.params.id, { // Find the training session by ID and update it with the new data from the form submission
        sessionDate: req.body.sessionDate,
        distance: req.body.distance,
        durationMinutes: req.body.durationMinutes,
        level: req.body.level
    }, 
    { runValidators: true}) 
        .then((result) => res.redirect("/training"))
        .catch((error) => { 
            console.log(error);
            res.status(500).send("Could not update training session");
        });
});

// ##### GET #####
//Retrive all the trainning sessions
app.get("/training", (req, res) => {
    Training.find()
        .populate('goal') // Populate the goal field with the associated SwimmingGoal document
        .sort({ sessionDate: -1 }) // Sort the sessions by sessionDate in descending order
        .then((sessions) => { // If sessions are found returns the sessions, if not returns an empty array. This is used to determine if should display the form to create a new session or the current session details.
            res.render("training", {
                title: "Training Sessions",
                sessions: sessions
            });
        })
        .catch((error) => {
            console.log(error);
            res.status(500).send("Could not load training sessions");
        });  
});
//Retrive the training session associated with a specific swimming goal
app.get("/training/:goal", (req, res) => {
    Training.find({ goal: req.params.goal })
        .then((sessions) => { // If sessions are found returns the sessions, if not returns an empty array. This is used to determine if should display the form to create a new session or the current session details.
            res.render("training", {
                title: "Training Sessions",
                sessions: sessions
            });
        })
        .catch((error) => {
            console.log(error);
            res.status(500).send("Could not load training sessions");
        });
});
//Retrive training sessions in a specific date range
app.get("/training/:startDate/:endDate", (req, res) => {
    const startDate = new Date(req.params.startDate);
    const endDate = new Date(req.params.endDate);
    
    Training.find({
        sessionDate: {
            $gte: startDate, // has to be greater than or equal to the start date
            $lte: endDate // has to be less than or equal to the end date
        }
    })
    .then((sessions) => {
        res.render("training", {
            title: "Training Sessions",
            sessions: sessions
        });
    })
    .catch((error) => {
        console.log(error);
        res.status(500).send("Could not load training sessions");
    });
});
// ##### DELETE #####
//Delete a training session
app.delete("/training/:id/delete", (req, res) => {
    Training.findByIdAndDelete(req.params.id)
        .then((result) => res.redirect("/training"))
        .catch((error) => {
            console.log(error);
            res.status(500).send("Could not delete training session");
        });
});

//####### TRAINING SESSION FORM ROUTES########
// Add a new training session form
app.get("/training-form", (req, res) => {

    SwimmingGoal.find({ status: true }) // Retrieve all active swimming goals to populate the goal selection dropdown in the form
        .then((goals) => {
            res.render("training-form", {
                title: "Add Training Session", 
                formMode: "create", // Pass the formMode variable to the view to indicate that this is an add form
                session: null, // Pass null for the training variable since this is an add form
                goals: goals // Pass the goals variable to the view to populate the goal selection dropdown
            });
        })
        .catch((error) => {
            console.log(error);
            res.status(500).send("Could not load the training form");
        });
});
// Edit an existing training session form
app.get("/training-form/:id/edit", (req, res) => {
    Training.findById(req.params.id)
        .populate('goal')
        .then((session) => {
            if (!session) { //check if session exists, if not return 404 error
                return res.status(404).send("Training session not found");
            }
            // Retrieve active swimming goals
            SwimmingGoal.find({ status: true })
                .then((goals) => {
                    res.render("training-form", {
                        title: "Edit Training Session",
                        formMode: "edit",
                        session: session,
                        goals: goals
                    });
                })
                .catch((error) => { // Handle any errors that occur during the retrieval of swimming goals
                    console.log(error);
                    res.status(500).send("Could not load the swimming goals");
                });

        })
        .catch((error) => { // Handle any errors that occur during the retrieval of the training session
            console.log(error);
            res.status(500).send("Could not load the training form");
        });

});
// ######### SWIMMING GOAL ROUTES #########

// ##### POST #####
//Create a new swimming goal
app.post("/swimming-goal", (req, res) => {

    const goal = new SwimmingGoal({ // Create a new instance of the SwimmingGoal model and get the data from the form submission
        startDate: req.body.startDate,
        endDate: req.body.endDate,
        targetDistance: req.body.targetDistance,
        targetFrequency: req.body.targetFrequency
    });

    goal.save() // Save the new goal to the database
        .then((result) => res.redirect("/swimming-goal")) // Redirect to the swimming goal page after successful save
        .catch((error) => { // Handle any errors that occur during the save operation
            console.log(error);
            res.status(500).send("Could not save swimming goal");
        });
});
//Edit the current swimming goal
app.post("/swimming-goal/:id/edit" , (req, res) => {

    SwimmingGoal.findByIdAndUpdate(req.params.id, { // Find the goal by ID and update it with the new data from the form submission
        endDate: req.body.endDate,
        targetDistance: req.body.targetDistance,
        targetFrequency: req.body.targetFrequency
    }, 
    { runValidators: true}) // Run validators and return the updated document
        .then((result) => res.redirect("/swimming-goal")) // Redirect to the swimming goal page after successful update
        .catch((error) => { // Handle any errors that occur during the update operation
            console.log(error);
            res.status(500).send("Could not update swimming goal");
        });
});

// ##### GET #####
//Retrive the data of the current swimming goal and display it on the swimming-goal page, if doesn't exist display the form to create a new goal
app.get("/swimming-goal", (req, res) => {

    SwimmingGoal.findOne({ status: true })
        .then((goal) => { // If a goal is found returns the goal, if not returns null. This is used to determine if should display the form to create a new goal or the current goal details.
            res.render("swimming-goal", {
                title: "Swimming Goal",
                goal: goal
            });
        })
        .catch((error) => {
            console.log(error);
            res.status(500).send("Could not load swimming goal");
        });

});

// ##### DELETE #####
//Delete the current swimming goal
app.delete("/swimming-goal/:id", (req, res) => {
    SwimmingGoal.findByIdAndDelete(req.params.id)
        .then((result) => res.redirect("/swimming-goal"))
        .catch((error) => {
            console.log(error);
            res.status(500).send("Could not delete swimming goal");
        });
});

// ##### ARCHIVE #####
//Archive the current swimming goal
app.post("/swimming-goal/:id/archive", (req, res) => {
    SwimmingGoal.findByIdAndUpdate(req.params.id,
        { status: false }, // Set the status to false to archive the goal
        { runValidators: true })
        .then((result) => res.redirect("/swimming-goal"))
        .catch((error) => {
            console.log(error);
            res.status(500).send("Could not archive swimming goal");
        });
});

// 404 ROUTE
app.use((req, res) => { //use act as a default route for all requests that don't match any of the above routes
    res.status(404).render("404", { title: "404" });
}); 

// CONNECT TO MONGODB ATLAS
const dbURI = process.env.MONGODB_URI;

mongoose.connect(dbURI)
    .then(() => {
        console.log("Connected to MongoDB");

        app.listen(port, () => {
            console.log(`Server running on port ${port}`);
            console.log(`Access the application at http://localhost:${port}`);
        });
    })
    .catch((error) => console.log(error));
