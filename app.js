const express = require("express");
const Database = require("better-sqlite3");

const app = express();
const db = new Database("studyplanner.db");

app.use(express.json());

/* ================= DATABASE ================= */

db.prepare(`
CREATE TABLE IF NOT EXISTS users (
id INTEGER PRIMARY KEY AUTOINCREMENT,
name TEXT,
email TEXT UNIQUE,
password TEXT
)
`).run();

db.prepare(`
CREATE TABLE IF NOT EXISTS tasks (
id INTEGER PRIMARY KEY AUTOINCREMENT,
user_id INTEGER,
title TEXT,
date TEXT,
category TEXT,
priority TEXT,
completed INTEGER DEFAULT 0
)
`).run();

/* ================= AUTH ================= */

app.post("/api/register",(req,res)=>{
const {name,email,password}=req.body;
if(!name||!email||!password) return res.json({success:false});
try{
db.prepare(`INSERT INTO users(name,email,password) VALUES(?,?,?)`)
.run(name.trim(),email.trim(),password.trim());
res.json({success:true});
}catch{
res.json({success:false});
}
});

app.post("/api/login",(req,res)=>{
const {email,password}=req.body;
const user=db.prepare(`
SELECT * FROM users WHERE email=? AND password=?
`).get(email.trim(),password.trim());
if(user) res.json({success:true,user});
else res.json({success:false});
});

/* ================= TASK API ================= */

app.get("/api/tasks/:id",(req,res)=>{
const tasks=db.prepare(`
SELECT * FROM tasks WHERE user_id=? ORDER BY date
`).all(req.params.id);
res.json(tasks);
});

app.post("/api/tasks",(req,res)=>{
const {user_id,title,date,category,priority}=req.body;
if(!title||!date) return res.json({success:false});
db.prepare(`
INSERT INTO tasks(user_id,title,date,category,priority)
VALUES(?,?,?,?,?)
`).run(user_id,title,date,category,priority);
res.json({success:true});
});

app.put("/api/tasks/:id",(req,res)=>{
const {completed}=req.body;
db.prepare(`UPDATE tasks SET completed=? WHERE id=?`)
.run(completed,req.params.id);
res.json({success:true});
});

app.delete("/api/tasks/:id",(req,res)=>{
db.prepare(`DELETE FROM tasks WHERE id=?`)
.run(req.params.id);
res.json({success:true});
});

/* ================= FRONTEND ================= */

app.get("/",(req,res)=>{
res.send(`
<!DOCTYPE html>
<html>
<head>
<title>🎓 Smart Study Planner</title>
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<script src="https://cdn.jsdelivr.net/npm/chart.js"></script>

<style>
body{
margin:0;
font-family:Arial;
background:linear-gradient(135deg,#4e73df,#1cc88a);
display:flex;
justify-content:center;
padding:20px;
transition:0.4s;
}
.dark{
background:#1e1e1e;
color:white;
}
.container{
background:white;
width:100%;
max-width:900px;
padding:20px;
border-radius:15px;
box-shadow:0 10px 25px rgba(0,0,0,0.2);
transition:0.4s;
}
.dark .container{
background:#2c2c2c;
}
h1{text-align:center;}
input,select{
padding:10px;
border-radius:8px;
border:1px solid #ccc;
margin:5px 0;
width:100%;
}
button{
padding:10px 15px;
border:none;
border-radius:8px;
cursor:pointer;
margin:5px;
background:#4e73df;
color:white;
font-weight:bold;
}
button:hover{opacity:0.8;}
ul{list-style:none;padding:0;}
li{
background:#f8f9fc;
padding:10px;
margin-bottom:8px;
border-radius:10px;
display:flex;
justify-content:space-between;
align-items:center;
}
.dark li{background:#3a3a3a;}
.completed{text-decoration:line-through;background:#d4edda;}
.stats{margin-top:15px;font-weight:bold;}
canvas{margin-top:20px;}
.hidden{display:none;}
</style>
</head>

<body>
<div class="container">

<div id="authSection">
<h1>🔐 Login / Register</h1>
<input id="name" placeholder="👤 Name">
<input id="email" placeholder="📧 Email">
<input id="password" type="password" placeholder="🔑 Password">
<button onclick="register()">📝 Register</button>
<button onclick="login()">🔓 Login</button>
<p id="authMsg"></p>
</div>

<div id="appSection" class="hidden">
<h1>🎓 Smart Study Planner</h1>
<button onclick="logout()">🚪 Logout</button>
<button onclick="toggleDark()">🌙 Dark Mode</button>

<input id="title" placeholder="📌 Task Title">
<input type="date" id="date">
<select id="category">
<option>📚 Study</option>
<option>📝 Assignment</option>
<option>📖 Revision</option>
<option>🎯 Exam</option>
</select>
<select id="priority">
<option value="High">🔴 High</option>
<option value="Medium">🟡 Medium</option>
<option value="Low">🟢 Low</option>
</select>
<button onclick="addTask()">➕ Add Task</button>

<ul id="list"></ul>

<div class="stats">
🔥 Streak: <span id="streak">0</span> days |
📊 Productivity: <span id="productivity">0%</span>
</div>

<canvas id="doughnutChart"></canvas>
<canvas id="weeklyChart"></canvas>
<canvas id="monthlyChart"></canvas>

<div id="aiBox"></div>

</div>
</div>

<script>

let currentUser=null;
let doughnutChart,weeklyChart,monthlyChart;

/* ================= AUTH ================= */

async function register(){
const name=document.getElementById("name").value.trim();
const email=document.getElementById("email").value.trim();
const password=document.getElementById("password").value.trim();
if(!name||!email||!password){
document.getElementById("authMsg").innerText="⚠ Fill all fields!";
return;
}
const res=await fetch("/api/register",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,email,password})});
const data=await res.json();
document.getElementById("authMsg").innerText=data.success?"✅ Registered!":"❌ Email exists!";
}

async function login(){
const email=document.getElementById("email").value.trim();
const password=document.getElementById("password").value.trim();
const res=await fetch("/api/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,password})});
const data=await res.json();
if(data.success){
currentUser=data.user;
document.getElementById("authSection").classList.add("hidden");
document.getElementById("appSection").classList.remove("hidden");
loadTasks();
}else{
document.getElementById("authMsg").innerText="❌ Invalid Login!";
}
}

function logout(){
location.reload();
}

/* ================= TASKS ================= */

async function loadTasks(){
const res=await fetch("/api/tasks/"+currentUser.id);
const tasks=await res.json();

const list=document.getElementById("list");
list.innerHTML="";
let completed=0;
let weekly=0;
let streak=0;

const today=new Date().toISOString().split("T")[0];
const weekAgo=new Date();
weekAgo.setDate(weekAgo.getDate()-7);

tasks.forEach(t=>{
if(t.completed){
completed++;
if(new Date(t.date)>=weekAgo) weekly++;
if(t.date===today) streak++;
}
const li=document.createElement("li");
if(t.completed) li.classList.add("completed");
li.innerHTML=\`
<span>\${t.title} | \${t.date}</span>
<div>
<button onclick="completeTask(\${t.id},\${t.completed})">✅</button>
<button onclick="deleteTask(\${t.id})">🗑️</button>
</div>\`;
list.appendChild(li);
});

document.getElementById("streak").innerText=streak;
const productivity=tasks.length?Math.round((completed/tasks.length)*100):0;
document.getElementById("productivity").innerText=productivity+"%";

updateDoughnut(tasks.length,completed);
updateWeekly(tasks);
updateMonthly(tasks);
smartAI(productivity);
}

async function addTask(){
const title=document.getElementById("title").value;
const date=document.getElementById("date").value;
const category=document.getElementById("category").value;
const priority=document.getElementById("priority").value;
await fetch("/api/tasks",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({user_id:currentUser.id,title,date,category,priority})});
loadTasks();
}

async function deleteTask(id){
await fetch("/api/tasks/"+id,{method:"DELETE"});
loadTasks();
}

async function completeTask(id,status){
await fetch("/api/tasks/"+id,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({completed:status?0:1})});
loadTasks();
}

/* ================= CHARTS ================= */

function updateDoughnut(total,done){
const ctx=document.getElementById("doughnutChart");
if(doughnutChart) doughnutChart.destroy();
const percent=total?Math.round((done/total)*100):0;

doughnutChart=new Chart(ctx,{
type:"doughnut",
data:{labels:["Done","Remaining"],datasets:[{data:[done,total-done],backgroundColor:["#1cc88a","#e74a3b"]}]},
options:{
cutout:"70%",
plugins:{
tooltip:{enabled:true},
legend:{position:"bottom"}
}
},
plugins:[{
id:"centerText",
beforeDraw(chart){
const {width,height,ctx}=chart;
ctx.restore();
ctx.font="30px Arial";
ctx.textAlign="center";
ctx.fillText(percent+"%",width/2,height/2);
ctx.save();
}
}]
});
}

function updateWeekly(tasks){
const ctx=document.getElementById("weeklyChart");
if(weeklyChart) weeklyChart.destroy();
let labels=[],data=[];
for(let i=6;i>=0;i--){
const d=new Date();
d.setDate(d.getDate()-i);
const ds=d.toISOString().split("T")[0];
labels.push(ds.slice(5));
data.push(tasks.filter(t=>t.completed&&t.date===ds).length);
}
weeklyChart=new Chart(ctx,{type:"bar",data:{labels,datasets:[{label:"📅 Weekly",data,backgroundColor:"#4e73df"}]}});
}

function updateMonthly(tasks){
const ctx=document.getElementById("monthlyChart");
if(monthlyChart) monthlyChart.destroy();
let labels=[],data=[];
for(let i=29;i>=0;i--){
const d=new Date();
d.setDate(d.getDate()-i);
const ds=d.toISOString().split("T")[0];
labels.push(ds.slice(5));
data.push(tasks.filter(t=>t.completed&&t.date===ds).length);
}
monthlyChart=new Chart(ctx,{type:"line",data:{labels,datasets:[{label:"📆 Monthly",data,borderColor:"#1cc88a",fill:false}]}});

}

function smartAI(score){
let msg="";
if(score>=80) msg="🚀 Excellent Performance!";
else if(score>=50) msg="👍 Good Going!";
else msg="⚠ Focus more on high priority tasks!";
document.getElementById("aiBox").innerHTML="<h3>🤖 Smart AI Suggestion</h3>"+msg;
}

function toggleDark(){
document.body.classList.toggle("dark");
}

</script>
</body>
</html>
`);
});

app.listen(3000, "0.0.0.0", () => {
    console.log("🚀 Running on network");
});