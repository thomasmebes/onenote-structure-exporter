@{
    # Workspace-Konfig fuer PSScriptAnalyzer.
    # Die Funktions-Namen Clean-Title, Escape-Html, Make-Slug usw. nutzen "unapproved verbs" -
    # sind aber im Original-Skript gewollt (interne Helfer, kein Cmdlet-Modul).
    # Genauso ignorieren wir Switch-Default-False (PSAvoidDefaultValueSwitchParameter).
    ExcludeRules = @(
        'PSUseApprovedVerbs',
        'PSAvoidUsingPositionalParameters',
        'PSAvoidGlobalVars',
        'PSAvoidUsingWriteHost'
    )

    # Generelle Regeln aktivieren bis auf die obigen
    IncludeDefaultRules = $true

    # Spezielle Severity-Anpassungen
    Severity = @('Error', 'Warning')
}
