# Seoul Smart City Dashboard: Academic Presentation Script

## Slide 1: Title
Good morning/afternoon everyone.  
Our project is **Seoul Smart City Dashboard**, but in this presentation we explain it as a **Big Data Analysis system**, not only as a dashboard.

The project collects real Seoul city data, stores historical snapshots, analyzes trends and correlations, predicts traffic risk, and explains the result through a dashboard.

The main big-data loop is: **collect, store, analyze, predict, and explain**.

## Slide 2: Team and Project Scope
This is our team for the Big Data Analysis class.

I am **Tsogtsaikhan Uilsbat**, ID **202438403**, the team leader. I worked on project integration and making sure the backend, frontend, analytics, and presentation connected together.

The other team members contributed across the workflow:
**Ganbold Enkhjin** worked on data collection and API testing.  
**Erdenetogtokh Dulguun** worked on backend API integration.  
**다시더르지오링고** worked on data cleaning and backend support.  
**Otgonjargal Murun** worked on the frontend dashboard UI.  
**Baatarchuluun Uyanga** worked on database and snapshot storage.  
**Boldkhuyag Munkhjargal** worked on analytics and visualization.  
**Nasanjargal Khangaibazar** worked on testing and presentation.

## Slide 3: Research Problem
The problem is that smart-city decisions require many signals at the same time.

Traffic speed alone is not enough. Population crowding, weather, pollution, public transport, bike availability, and road incidents can all affect city operations.

So our research question is: **Can public urban data streams be transformed into understandable traffic and operations risk?**

## Slide 4: Data Sources
We used multiple real data sources.

Seoul CITYDATA provides traffic, population, subway, and bus information.  
Seoul bikeList provides Ttareungi bike station availability.  
Seoul AccInfo provides roadwork, road restrictions, and accidents.  
Open-Meteo provides weather and air-quality information.  
SQLite stores repeated snapshots so live data becomes historical data.

This gives our project data variety, which is important for big-data analysis.

## Slide 5: Big Data Characteristics
This slide explains the project using the **5Vs of Big Data**.

For **Volume**, we collected hundreds of historical snapshots.  
For **Velocity**, the backend repeatedly collects new observations and the UI refreshes live.  
For **Variety**, we combine traffic, crowding, weather, pollution, transport, and incidents.  
For **Veracity**, the data comes from public government and Open-Meteo sources.  
For **Value**, the system gives risk labels and operations recommendations.

This slide helps frame the project academically as a big-data system.

## Slide 6: Architecture
This is the system architecture.

External APIs send data into the FastAPI backend.  
The backend cleans and organizes the data.  
SQLite stores timestamped snapshots.  
The analytics layer calculates hourly averages, correlations, and risk scores.  
Finally, the React UI explains the results with KPI cards, charts, forecasts, and alerts.

This is an end-to-end pipeline, not only a frontend dashboard.

## Slide 7: Data Pipeline
This slide shows how raw API responses become analytical features.

First, the system requests data from Seoul and Open-Meteo APIs.  
Second, it normalizes labels and missing values.  
Third, it extracts features such as speed, congestion score, PM2.5, PM10, and population midpoint.  
Fourth, it stores the values into SQLite.  
Fifth, it aggregates them into hourly averages and trends.  
Finally, it explains the result as risk labels and recommendations.

## Slide 8: Analytics Methodology
Our analytics methodology uses several steps.

Data cleaning handles missing values and translated labels.  
Feature extraction creates numerical values from raw data.  
Aggregation calculates hourly averages.  
Trend analysis tracks changes over time.  
Correlation analysis measures relationships between variables.  
Risk scoring turns the metrics into High, Medium, or Low decisions.

The methods are explainable, which is important for a university prototype.

## Slide 9: Historical Evidence
This slide shows actual evidence from stored snapshots.

For Gangnam Station, early-hour traffic speed was around 18 to 20 km/h. Later, during afternoon and evening hours, speed dropped closer to 12 to 16 km/h.

The peak crowding time was around **16:34**, with about **91,000 estimated people**.

This shows that the stored data can reveal patterns, not just current status.

## Slide 10: Correlation Analysis
This slide is one of the most important analytical slides.

We calculated correlations using the stored Gangnam snapshots.

Population and congestion had a strong positive correlation of **+0.955**.  
Temperature and traffic speed had a negative correlation of **-0.918**.  
PM2.5 and speed had a negative correlation of **-0.650**.  
PM10 and speed had a negative correlation of **-0.653**.

This does not prove causation, but it shows which signals are useful for monitoring and future modeling.

## Slide 11: Prediction Methodology
The prediction layer uses rule-based risk scoring.

For example, if recent speed is below 20 km/h, traffic pressure is high. If population is above 80,000, there is a crowding concern. If there are more than three active incidents, operations attention increases.

The system combines these signals into High, Medium, or Low risk.

We chose this approach because it is explainable and suitable for the amount of data currently collected.

## Slide 12: Decision Support
This slide shows how the dashboard supports decisions.

KPI cards summarize traffic, weather, pollution, and transport.  
Forecast cards explain risk levels in plain English.  
Trend charts show collected time ranges and coverage notes.  
Road alerts translate raw notices into operational meaning.

The goal is not only to show data, but to make the data understandable.

## Slide 13: Challenges and Limitations
There are some limitations.

The collection window is still short, so some hours have fewer samples.  
Some APIs can fail or return unavailable data.  
The forecast is rule-based, so it is simple and explainable but not yet a fully trained machine-learning model.  
The project currently covers selected Seoul areas.  
SQLite is good for a prototype, but PostgreSQL would be better for larger scale.

Explaining limitations makes the analysis more credible.

## Slide 14: Future Work
Future work should improve the analysis.

First, we should collect several days or weeks of data.  
Second, we should compare more Seoul areas.  
Third, we should move from SQLite to PostgreSQL.  
Fourth, we should evaluate prediction models, such as regression or time-series models.  
Fifth, we should measure how incidents affect traffic and crowding.

These steps would make the project stronger as a real smart-city analytics platform.

## Slide 15: Conclusion
To conclude, this project demonstrates a complete big-data loop for Seoul smart-city analysis.

We used real APIs, stored data historically, cleaned and aggregated features, analyzed trends and correlations, created risk scores, and explained the result through a dashboard.

The final message is: **this is not only a dashboard demo; it is an evidence-based urban data analysis pipeline.**

Thank you.

