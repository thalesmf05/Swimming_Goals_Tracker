// app.js
// IMPORT MODULES
require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");

const SwimmingGoal = require("./models/swimmingGoal");
const Training = require("./models/training");

// CONFIGURE EXPRESS AND EJS
const app = express();
const port = process.env.PORT || 3000; // Use the PORT environment variable if available, otherwise default to 3000

app.set("view engine", "ejs");

// MIDDLEWARE
app.use(express.static("public")); // allow application to access style.css and script.js in public folder
app.use(express.urlencoded({ extended: true })); // allow application to get data from a submitted form
app.use("/vendor/chart.js", express.static("node_modules/chart.js/dist")); // allow application to access chart.js library in node_modules folder

// DASHBOARD ROUTE

app.get("/", async (req, res) => {
    try {
        // Retrieve the active swimming goal
        const goal = await SwimmingGoal.findOne({ status: true });

        let sessions = [];

        // Retrieve training sessions linked to the active goal
        if (goal) {
            sessions = await Training.find({ goal: goal._id })
                .sort({ sessionDate: 1 });
        }

        // Calculate total distance
        const totalDistance = sessions.reduce((total, session) => {
            return total + session.distance;
        }, 0);

        // Calculate total training sessions
        const totalSessions = sessions.length;

        // Calculate average distance
        const averageDistance = totalSessions > 0
            ? Math.round(totalDistance / totalSessions)
            : 0;

        // Calculate remaining distance
        const remainingDistance = goal
            ? Math.max(goal.targetDistance - totalDistance, 0)
            : 0;

        // Calculate goal completion percentage
        const completionPercentage = goal && goal.targetDistance > 0
            ? Math.min((totalDistance / goal.targetDistance) * 100, 100)
            : 0;

        // Calculate distance by training level
        const a0Distance = sessions
            .filter(session => session.level === "A0") //select only the sessions A0
            .reduce((total, session) => total + session.distance, 0); //sum the distance of all sessions 

        const a1Distance = sessions
            .filter(session => session.level === "A1")
            .reduce((total, session) => total + session.distance, 0);

        const a2Distance = sessions
            .filter(session => session.level === "A2")
            .reduce((total, session) => total + session.distance, 0);

        const a3Distance = sessions
            .filter(session => session.level === "A3")
            .reduce((total, session) => total + session.distance, 0);

        res.render("index", {
            title: "Dashboard",
            goal,
            totalDistance,
            totalSessions,
            averageDistance,
            remainingDistance,
            completionPercentage,
            a0Distance,
            a1Distance,
            a2Distance,
            a3Distance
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
        goal: req.body.goal || null // Get the goal from the form submission to associate the training session with a specific swimming goal, or set it to null if no goal is selected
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
        level: req.body.level,
        goal: req.body.goal || null // Get the goal from the form submission to associate the training session with a specific swimming goal, or set it to null if no goal is selected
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
app.post("/training/:id/delete", (req, res) => {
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
// ################################# SWIMMING GOAL ROUTES ######################################

// ##### POST #####
//Create a new swimming goal
app.post("/swimming-goal-form", (req, res) => {

    const goal = new SwimmingGoal({ // Create a new instance of the SwimmingGoal model and get the data from the form submission
        name: req.body.name,
        description: req.body.description,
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
app.post("/swimming-goal-form/:id/edit" , (req, res) => {

    SwimmingGoal.findByIdAndUpdate(req.params.id, { // Find the goal by ID and update it with the new data from the form submission
        name: req.body.name,
        description: req.body.description,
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

//Delete all archived swimming goals
app.post("/swimming-goal/clear-archived", (req, res) => {
    SwimmingGoal.deleteMany({ status: false }) // Delete all goals with status set to false (archived)
        .then((result) => res.redirect("/swimming-goal"))
        .catch((error) => {
            console.log(error);
            res.status(500).send("Could not clear archived swimming goals");
        });
});

// ##### GET #####
//Retrive the data of the current swimming goal and display it on the swimming-goal page, if doesn't exist display the form to create a new goal
// Retrieve the current swimming goal
app.get("/swimming-goal", (req, res) => {

    SwimmingGoal.findOne({ status: true })
        .then((goal) => {

            if (goal) {
                Training.find({ goal: goal._id })
                    .then((sessions) => {

                        // Calculate total distance
                        const totalDistance = sessions.reduce((total, session) => {
                            return total + session.distance;
                        }, 0);

                        // Calculate remaining distance
                        const remainingDistance = Math.max(
                            goal.targetDistance - totalDistance, 0
                        );

                        // Calculate progress percentage
                        const completionPercentage = Math.min(
                            (totalDistance / goal.targetDistance) * 100, 100
                        );

                        SwimmingGoal.find({ status: false }) // Retrieve archived swimming goals to display them on the swimming-goal page
                            .then((archivedGoals) => {
                                res.render("swimming-goal", {
                                    title: "Swimming Goal",
                                    goal,
                                    totalDistance,
                                    remainingDistance,
                                    completionPercentage,
                                    archivedGoals
                                });
                            });
                    });
            } else {
                SwimmingGoal.find({ status: false }) // Retrieve archived swimming goals to display them on the swimming-goal page
                    .then((archivedGoals) => {
                        res.render("swimming-goal", {
                            title: "Swimming Goal",
                            goal: null,
                            archivedGoals
                        });
                    });
            }
        })
        .catch((error) => {
            console.log(error);
            res.status(500).send("Could not load swimming goal");
        });
});

//Get the form to edit the current swimming goal
app.get("/swimming-goal-form/:id/edit", (req, res) => {
    SwimmingGoal.findById(req.params.id)
        .then((goal) => {
            if (!goal) { //check if goal exists, if not return 404 error
                return res.status(404).send("Swimming goal not found");
            }
            res.render("swimming-goal-form", {
                title: "Edit Swimming Goal",
                formMode: "edit",
                goal: goal
            });
        })
        .catch((error) => { // Handle any errors that occur during the retrieval of the swimming goal
            console.log(error);
            res.status(500).send("Could not load the swimming goal form");
        });
});

//Get tge form to create a new swimming goal
app.get("/swimming-goal-form", (req, res) => {
    res.render("swimming-goal-form", {
        title: "Create Swimming Goal",
        formMode: "create",
        goal: null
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

        app.listen(port, "0.0.0.0", () => {
            console.log(`Server running on port ${port}`);
            console.log(`Access the application at http://localhost:${port}`);
        });
    })
    .catch((error) => console.log(error));
