async function getSession() {
    // 1. Récupération session
    const res = await fetch("/pybee/studio/api/session.py", {
        method: "POST",
        credentials: "include",
        body: new URLSearchParams({ action: "read" })
    });
    let session = await res.json();
    // 2. Vérification
    if(!session || session.status || !session.auth) {
        if (window.opener.modelWindow) window.opener.modelWindow.close();
        if (window.opener.prototypageWindow) window.opener.prototypageWindow.close();
        if (window.opener.credentialslWindow) window.opener.credentialslWindow.close();
        window.opener.location.href = "signin.html";
        window.close();
        return;
    }
    return session
}

const profileRoot = {
    "environment": "production",

    "target": {
        "kind": "server", // select : local, shared, server, container, managed
        "provider": "generic",
        "os": "linux" // select : linux, windows
    },

    "connections": {},

    "transport": {
        "type": "sftp",
        "connectionRef": "null"
    },
    "execution": {
        "type": "ssh",
        "connectionRef": "null"
    },

    "paths": {
        "staging": "",
        "application": "",
        "public": "",
        "private": ""
    },

    "web": {
        "server": "apache", // select : apache, iis, nginx, managed
        "baseUrl": "https://www.exemple.fr",
        "pythonApiMode": "cgi",
        "configurationMode": "existing"
    },

    "python": {
        "executable": "/usr/bin/python3", // tf
        "environment": "venv", // fixé à venv
        "venvPath": "/var/www/mon_site/private/venv", // paths.private/python.environment
        "requirementsFile": "requirements.txt"
    },

    "database": {
        "enabled": true,
        "models": []
    },

    "deployment": {
        "archiveFormat": "zip",
        "overwriteFiles": true,
        "backupBeforeDeploy": true,
        "cleanupOnSuccess": true,
        "keepFilesOnFailure": true
    },

    "healthCheck": {
        "enabled": true,
        "url": "https://www.exemple.fr/api/health.py",
        "expectedStatus": 200,
        "timeoutSeconds": 15
    }
};

// récupérer l'identifiant du projet
const params = new URLSearchParams(window.location.search)
const projectid = params.get("projectid")

async function initDeployment() {
    const session = await getSession()
    renderProfiles(document.getElementById("profiles"))
}

async function renderProfiles(element) {
    try {
        const response = await fetch("/pybee/studio/api/deployments_profiles.py", {
            method: "POST",
            credentials: "include",
            body: new URLSearchParams({
                action: "getbyproject",
                id_project: parseInt(projectid)
            })
        });
        if (!response.ok) throw new Error(`Erreur HTTP ${response.status}`);
        const profiles = await response.json();
        if (!Array.isArray(profiles)) throw new Error(profiles.error || t("error"));

        element.replaceChildren();

        if (profiles.length === 0) {
            element.textContent = t("noprofile");
            return;
        }
        console.log(profiles)
        for(p of profiles) {
            const profilecontent = JSON.parse(p.profilecontent)
            let panel_header = document.createElement("div")
            panel_header.className = "accordion"
            let name = document.createElement("div")
            name.append(`${p.name}`)
            let env = document.createElement("div")
            env.append(`${profilecontent.environment}`)
            let desc = document.createElement("div")
            desc.append(`${p.description}`)
            panel_header.append(name, "-", env, "-", desc)
            element.append(panel_header)

            let actions = document.createElement("div")
            actions.className = "accordion-actions"
            let editbutton = document.createElement("button")
            editbutton.type = "button"
            //editbutton.innerText = "Editer"
            editbutton.innerHTML = `
                <svg width="15" height="15" viewBox="0 0 24 24"
                        fill="none" stroke="currentColor" stroke-width="2"
                        stroke-linecap="round" stroke-linejoin="round"
                        aria-hidden="true">
                    <path d="m16 3 5 5-12 12-6 1 1-6Z"/>
                    <path d="m14 5 5 5"/>
                </svg>
            `;
            editbutton.className = "btn"
            actions.append(editbutton)

            let delbutton = document.createElement("button")
            delbutton.type = "button"
            delbutton.innerHTML = `
                <svg width="15" height="15" viewBox="0 0 24 24"
                        fill="none" stroke="#dc2626" stroke-width="2"
                        stroke-linecap="round" aria-hidden="true">
                    <path d="m6 6 12 12M18 6 6 18"/>
                </svg>
            `;
            delbutton.className = "btn"
            actions.append(delbutton)

            let validatebutton = document.createElement("button")
            validatebutton.type = "button"
            validatebutton.innerText = "Appliquer"
            validatebutton.className = "btn btn-primary"
            actions.append(validatebutton)

            let testbutton = document.createElement("button")
            testbutton.type = "button"
            testbutton.innerText = "Tester la connexion"
            testbutton.className = "btn btn-primary"
            actions.append(testbutton)

            let deploybutton = document.createElement("button")
            deploybutton.type = "button"
            deploybutton.innerText = "Déployer"
            deploybutton.className = "btn btn-primary"
            actions.append(deploybutton)

            panel_header.append(actions)

            let panel_content = document.createElement("div")
            panel_content.className = "accordion-panel"
            panel_content.innerHTML = `
                <div class="dialog-section" style="margin:10px;">
                    <div class="dialog-row">
                        <label class="label-title">1 - Connexions</label>
                        <button type="button" class="btn btn-primary" id="add_connection">Ajouter une connexion</button>
                    </div>
                    <div class="dialog-row" id="connections-${p.id}">
                        <!-- liste des connexions -->
                    </div>
                </div>
                <div class="dialog-column">
                    <div class="dialog-section" style="margin-left:10px; margin-bottom:10px;">
                        <div class="dialog-row">
                            <label class="label-title">2 - Cible</label>
                        </div>
                        <div class="dialog-row">
                            <label for="target-kind-${p.id}">Serveur cible :</label>
                        </div>
                        <div class="dialog-row">
                            <select id="target-kind-${p.id}">
                                <option value="local"${profilecontent.target.kind === "local"?" selected":""}>Serveur local</option>
                                <option value="shared"${profilecontent.target.kind === "shared"?" selected":""}>Server partagé</option>
                                <option value="server"${profilecontent.target.kind === "server"?" selected":""}>Server dédié</option>
                                <option value="container"${profilecontent.target.kind === "container"?" selected":""}>Container</option>
                                <option value="managed"${profilecontent.target.kind === "managed"?" selected":""}>Server géré</option>
                            </select>
                        </div>
                        <div class="dialog-row">
                            <label for="target-os-${p.id}">Système cible :</label>
                        </div>
                        <div class="dialog-row">
                            <select id="target-os-${p.id}">
                                <option value="linux"${profilecontent.target.os === "linux"?" selected":""}>Linux</option>
                                <option value="windows"${profilecontent.target.os === "windows"?" selected":""}>Windows</option>
                            </select>
                        </div>
                    </div>
                    <div class="dialog-section" style="margin-left:10px; margin-bottom:10px;">
                        <div class="dialog-row">
                            <label class="label-title">6 - Dossiers</label>
                        </div>
                        <div class="dialog-row">
                            <label for="paths-application-${p.id}">Dossier d'installation :</label>
                        </div>
                        <div class="dialog-row">
                            <input id="paths-application-${p.id}" type="text" value="${profilecontent.paths.application}">
                        </div>
                        <div class="dialog-row">
                            <label for="paths-public-${p.id}">Dossier exposé au public :</label>
                        </div>
                        <div class="dialog-row">
                            <input id="paths-public-${p.id}" type="text" value="${profilecontent.paths.public}">
                        </div>
                        <div class="dialog-row">
                            <label for="paths-private-${p.id}">Dossier confidentiel :</label>
                        </div>
                        <div class="dialog-row">
                            <input id="paths-private-${p.id}" type="text" value="${profilecontent.paths.private}">
                        </div>
                    </div>
                </div>
                <div class="dialog-column">
                    <div class="dialog-section" style="margin-left:10px; margin-bottom:10px;">
                        <div class="dialog-row">
                            <label class="label-title">3 - Transport</label>
                        </div>
                        <div class="dialog-row">
                            <label for="type-transport-${p.id}">Type :</label>
                        </div>
                        <div class="dialog-row">
                            <select id="type-transport-${p.id}">
                                <option value="local"${profilecontent.transport.type === "local"?" selected":""}>Copie locale</option>
                                <option value="sftp"${profilecontent.transport.type === "sftp"?" selected":""}>SFTP (via SSH)</option>
                                <option value="ftps"${profilecontent.transport.type === "ftps"?" selected":""}>FTPS (FTP sécurisé)</option>
                                <option value="provider_api"${profilecontent.transport.type === "provider_api"?" selected":""}>API de l'hébergeur</option>
                            </select>
                        </div>
                        <div class="dialog-row">
                            <label for="connref-transport-${p.id}">Référence à la connexion :</label>
                        </div>
                        <div class="dialog-row">
                            <select id="connref-transport-${p.id}"></select>
                        </div>
                    </div>
                    <div class="dialog-section" style="margin-left:10px; margin-bottom:10px;">
                        <div class="dialog-row">
                            <label class="label-title">7 - Python</label>
                        </div>
                        <div class="dialog-row">
                            <label for="python-executable-${p.id}">Exécutable Python :</label>
                        </div>
                        <div class="dialog-row">
                            <input id="python-executable-${p.id}" type="text" value="${profilecontent.python.executable}">
                        </div>
                    </div>
                </div>
                <div class="dialog-column">
                    <div class="dialog-section" style="margin-left:10px; margin-bottom:10px;">
                        <div class="dialog-row">
                            <label class="label-title">4 - Execution</label>
                        </div>
                        <div class="dialog-row">
                            <label for="type-execution-${p.id}">Type :</label>
                        </div>
                        <div class="dialog-row">
                            <select id="type-execution-${p.id}">
                                <option value="local"${profilecontent.execution.type === "local"?" selected":""}>Exécution locale</option>
                                <option value="ssh"${profilecontent.execution.type === "ssh"?" selected":""}>SSH</option>
                                <option value="agent"${profilecontent.execution.type === "agent"?" selected":""}>Agent distant</option>
                                <option value="provider_api"${profilecontent.execution.type === "provider_api"?" selected":""}>API de l'hébergeur</option>
                                <option value="manual"${profilecontent.execution.type === "manual"?" selected":""}>Exécution manuelle</option>
                            </select>
                        </div>
                        <div class="dialog-row">
                            <label for="connref-execution-${p.id}">Référence à la connexion :</label>
                        </div>
                        <div class="dialog-row">
                            <select id="connref-execution-${p.id}"></select>
                        </div>
                    </div>
                    <div class="dialog-section" style="margin-left:10px; margin-bottom:10px;">
                        <div class="dialog-row">
                            <label class="label-title">8 - Bases de données</label>
                        </div>
                        <div class="dialog-row-with-checkbox" style="margin-bottom:10px; margin-top:10px;">
                            <input type="checkbox" id="database-enabled-${p.id}"${profilecontent.database.enabled?" checked":""}/>
                            <label for="database-enabled-${p.id}">Déployer la base de données</label>
                        </div>
                        <div class="dialog-row" id="models-${p.id}"></div>
                    </div>
                </div>
                <div class="dialog-column">
                    <div class="dialog-section" style="margin-left:10px; margin-bottom:10px;">
                        <div class="dialog-row">
                            <label class="label-title">5 - Web</label>
                        </div>
                        <div class="dialog-row">
                            <label for="web-server-${p.id}">Serveur :</label>
                        </div>
                        <div class="dialog-row">
                            <select id="web-server-${p.id}">
                                <option value="apache"${profilecontent.web.server === "apache"?" selected":""}>Apache</option>
                                <option value="iis"${profilecontent.web.server === "iis"?" selected":""}>IIS</option>
                                <option value="nginx"${profilecontent.web.server === "nginx"?" selected":""}>Nginx</option>
                                <option value="managed"${profilecontent.web.server === "managed"?" selected":""}>Géré de l'hébergeur</option>
                            </select>
                        </div>
                        <div class="dialog-row">
                            <label for="web-baseurl-${p.id}">Adresse du site :</label>
                        </div>
                        <div class="dialog-row">
                            <input id="web-baseurl-${p.id}" type="text" value="${profilecontent.web.baseUrl}">
                        </div>
                    </div>
                    <div class="dialog-section" style="margin-left:10px; margin-bottom:10px;">
                        <div class="dialog-row">
                            <label class="label-title">9 - Déploiement</label>
                        </div>
                        <div class="dialog-row-with-checkbox" style="margin-bottom:10px; margin-top:10px;">
                            <input type="checkbox" id="deployment-overwrite-${p.id}"${profilecontent.deployment.overwriteFiles?" checked":""}/>
                            <label for="deployment-overwrite-${p.id}">Remplacer les fichiers existants</label>
                        </div>
                        <div class="dialog-row-with-checkbox">
                            <input type="checkbox" id="deployment-backup-${p.id}"${profilecontent.deployment.backupBeforeDeploy?" checked":""}/>
                            <label for="deployment-backup-${p.id}">Sauvegarder les fichiers avant leur remplacement</label>
                        </div>
                    </div>
                </div>`
            element.append(panel_content)

            displayConnections(document.getElementById(`connections-${p.id}`), p.id, profilecontent.connections)

            connection_ref_populate("transport", document.getElementById(`connref-transport-${p.id}`), profilecontent)
            connection_ref_populate("execution", document.getElementById(`connref-execution-${p.id}`), profilecontent)

            displayModels(document.getElementById(`models-${p.id}`), profilecontent)

            // les listeners
            document.getElementById("add_connection").addEventListener("click", () => {
                addconnection(projectid, p.id)
            })
            testbutton.addEventListener("click", () => {
                connectionTest(projectid, p.id)
            })
            editbutton.addEventListener("click", () => {
                editprofile(projectid, p.id)
            })
            delbutton.addEventListener("click", () => {
                delprofile(projectid, p.id)
            })
            actions.addEventListener("click", event => {
                event.stopPropagation();
            });
            panel_header.addEventListener("click", function() {
                this.classList.toggle("active");
                var panel = this.nextElementSibling;
                if (panel.style.maxHeight) {
                    panel.style.maxHeight = null;
                    panel.style.borderBottom = "0px"
                } else {
                    panel.style.maxHeight = panel.scrollHeight + "px";
                    panel.style.borderBottom = "1px solid #eee"
                } 
            });

            validatebutton.addEventListener("click", () => {
                saveprofile(p.id)
            })
        }
    } catch (error) {
        console.error(t("errorload"), error);
        element.textContent = t("errorreason");
    }
}

function connection_ref_populate(blocname, element, profilecontent) {
    element.replaceChildren(new Option("Pas de référence", "null"));
    for (const [connectionId, connection] of Object.entries(profilecontent.connections)) {
        element.add(new Option(connection.name, connectionId));
    }
    if (blocname === "transport") {
        element.value = profilecontent.transport?.connectionRef ?? "";
    } else {
        element.value = profilecontent.execution?.connectionRef ?? "";
    }
    if (element.selectedIndex === -1) {
        element.value = "";
    }    
}

function displayConnections(element, profileid, connections) {
    element.replaceChildren();
    if (Object.keys(connections).length === 0) {
        element.textContent = "Pas de connexion définie";
        return;
    }
    const colonnes = [
        ["name", "Nom"],
        ["host", "Hôte"],
        ["port", "Port"],
        ["username", "Utilisateur"],
        ["auth_method", "Méthode d'authentfication"]
    ];

    const tableau = document.createElement("table");
    tableau.className = "connections-table";

    const entete = tableau.createTHead().insertRow();

    for (const titre of [...colonnes.map(([, titre]) => titre), "Actions"]) {
        const cellule = document.createElement("th");
        cellule.scope = "col";
        cellule.textContent = titre;
        entete.append(cellule);
    }

    const corps = tableau.createTBody();

    for (const connection in connections) {
        const ligne = corps.insertRow();

        for (const [attribut] of colonnes) {
            ligne.insertCell().textContent = connections[connection][attribut] ?? "";
        }

        const actions = ligne.insertCell();
        actions.className = "connections-actions";

        const boutonEditer = document.createElement("button");
        boutonEditer.className = "connections-action connections-action-edit";
        boutonEditer.type = "button";
        boutonEditer.title = "Editer";
        boutonEditer.setAttribute("aria-label", boutonEditer.title);
        boutonEditer.innerHTML = `
            <svg width="24" height="24" viewBox="0 0 24 24"
                    fill="none" stroke="currentColor" stroke-width="2"
                    stroke-linecap="round" stroke-linejoin="round"
                    aria-hidden="true">
                <path d="m16 3 5 5-12 12-6 1 1-6Z"/>
                <path d="m14 5 5 5"/>
            </svg>
        `;
        boutonEditer.addEventListener("click", () => {
            editconnection(projectid, profileid, connection);
        });

        const boutonSupprimer = document.createElement("button");
        boutonSupprimer.className = "connections-action connections-action-delete";
        boutonSupprimer.type = "button";
        boutonSupprimer.title = "Supprimer";
        boutonSupprimer.setAttribute("aria-label", boutonSupprimer.title);
        boutonSupprimer.innerHTML = `
            <svg width="24" height="24" viewBox="0 0 24 24"
                    fill="none" stroke="#dc2626" stroke-width="2"
                    stroke-linecap="round" aria-hidden="true">
                <path d="m6 6 12 12M18 6 6 18"/>
            </svg>
        `;
        boutonSupprimer.addEventListener("click", () => {
            delconnection(profileid, connection)
        });

        actions.append(boutonEditer, boutonSupprimer);
    }

    element.append(tableau);

}

async function displayModels(element, profilecontent) {
    const response = await fetch("/pybee/studio/api/models.py", {
        method: "POST",
        credentials: "include",
        body: new URLSearchParams({
            action: "list",
            id_project: parseInt(projectid)
        })
    });
    if (!response.ok) throw new Error(`Erreur HTTP ${response.status}`);
    const models = await response.json();
    if (!Array.isArray(models)) throw new Error(models.error || t("error"));

    if (models.length === 0) {
        element.textContent = "Pas de modèle défini";
        return;
    }
    element.replaceChildren();

    const colonnes = [
        ["name", "Modèle"],
        ["engine", "Moteur"]
    ];

    const tableau = document.createElement("table");
    tableau.className = "connections-table modeles-deploiement";

    const entete = tableau.createTHead().insertRow();

    for (const titre of [...colonnes.map(([, titre]) => titre), "Mode"]) {
        const cellule = document.createElement("th");
        cellule.scope = "col";
        cellule.textContent = titre;
        entete.append(cellule);
    }

    const corps = tableau.createTBody();

    for (const model of models) {
        const ligne = corps.insertRow();
        const engineLabels = {
            mysql: "MySQL",
            pgsql: "PostgreSQL"
        };

        for (const [attribut] of colonnes) {
            const valeur = model[attribut];
            const texte = attribut === "engine"? (engineLabels[valeur] ?? valeur): valeur;
            ligne.insertCell().textContent = texte ?? "";
        }

        const actions = ligne.insertCell();
        actions.className = "connections-actions";

        const selectmode = document.createElement("select");
        selectmode.id = `model-${model.id}`
        selectmode.style.width = "90px"
        const oinstall = document.createElement("option")
        oinstall.value = "install"
        oinstall.textContent = "Création"
        const orebuild = document.createElement("option")
        orebuild.value = "rebuild"
        orebuild.textContent = "Recréation"
        selectmode.append(oinstall, orebuild)
        const savedModel = profilecontent.database.models.find(
            entry => String(entry.modelId) === String(model.id)
        );
        selectmode.value = savedModel?.mode ?? "install";
        actions.append(selectmode);
    }

    element.append(tableau);

}

async function saveprofile(profileid) {
    const response = await fetch("/pybee/studio/api/deployments_profiles.py", {
        method: "POST",
        credentials: "include",
        body: new URLSearchParams({
            action: "getbyid",
            id: profileid
        })
    });
    if (!response.ok) throw new Error(`Erreur HTTP ${response.status}`);
    const profile = await response.json();
    console.log(profile)
    modifiedprofilecontent = JSON.parse(profile.profilecontent)

    modifiedprofilecontent.target.kind = document.getElementById(`target-kind-${profileid}`).value
    modifiedprofilecontent.target.os = document.getElementById(`target-os-${profileid}`).value

    modifiedprofilecontent.transport.type = document.getElementById(`type-transport-${profileid}`).value
    if (modifiedprofilecontent.transport.type === "local") {
        modifiedprofilecontent.transport.connectionRef = "null"
    } else {
        modifiedprofilecontent.transport.connectionRef = document.getElementById(`connref-transport-${profileid}`).value
    }

    modifiedprofilecontent.execution.type = document.getElementById(`type-execution-${profileid}`).value
    if (modifiedprofilecontent.execution.type === "local") {
        modifiedprofilecontent.execution.connectionRef = "null"
    } else {
        modifiedprofilecontent.execution.connectionRef = document.getElementById(`connref-execution-${profileid}`).value
    }
    

    modifiedprofilecontent.web.server = document.getElementById(`web-server-${profileid}`).value
    modifiedprofilecontent.web.baseUrl = document.getElementById(`web-baseurl-${profileid}`).value.trim()

    modifiedprofilecontent.paths.application = document.getElementById(`paths-application-${profileid}`).value.trim()
    modifiedprofilecontent.paths.public = document.getElementById(`paths-public-${profileid}`).value.trim()
    modifiedprofilecontent.paths.private = document.getElementById(`paths-private-${profileid}`).value.trim()
    modifiedprofilecontent.paths.staging = modifiedprofilecontent.paths.application + "/staging"

    modifiedprofilecontent.python.executable = document.getElementById(`python-executable-${profileid}`).value.trim()
    modifiedprofilecontent.python.venvPath = modifiedprofilecontent.paths.private + "/" + modifiedprofilecontent.python.environment

    modifiedprofilecontent.database.enabled = document.getElementById(`database-enabled-${profileid}`).checked?true:false

    const getmodels = await fetch("/pybee/studio/api/models.py", {
        method: "POST",
        credentials: "include",
        body: new URLSearchParams({
            action: "list",
            id_project: parseInt(projectid)
        })
    });
    if (!getmodels.ok) throw new Error(`Erreur HTTP ${getmodels.status}`);
    const models = await getmodels.json();
    const newmodels = []
    for(m of models) {
        const currentModel = { 
            "modelId": m.id,
            "name": m.name,
            "credentialsRef": m.id_credentials,
            "engine": m.engine,
            "mode": document.getElementById(`model-${m.id}`).value
        }
        newmodels.push(currentModel)
    }
    modifiedprofilecontent.database.models = newmodels

    modifiedprofilecontent.deployment.overwriteFiles = document.getElementById(`deployment-overwrite-${profileid}`).checked?true:false
    modifiedprofilecontent.deployment.backupBeforeDeploy = document.getElementById(`deployment-backup-${profileid}`).checked?true:false

    await fetch("/pybee/studio/api/deployments_profiles.py", {
        method: "POST",
        credentials: "include",
        body: new URLSearchParams({
            action: "updateprofilecontent",
            id: parseInt(profileid),
            profilecontent: JSON.stringify(modifiedprofilecontent)
        })
    })
    .then(r => r.json())
    .then(updt => {
        console.log(updt)
        if (updt.status === "ok") {
            alert("Votre profil a bien été enregistré")
        } else {
            alert("Votre profil n'a pas été enregistré") 
        }
    })
}
