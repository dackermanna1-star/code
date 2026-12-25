#!/bin/bash
# Compiles once, then runs one real game client per argument, in parallel, each in its own folder.
#   tools/client.sh studio=model studio=faces tests=dialogue
# Two players on one server: tools/client.sh tests=host tests=guest
# Pictures end up in build/clients/<name>/screenshots, logs in build/clients/<name>.log.
cd "$(dirname "$0")/.." || exit 1
./gradlew gametestClasses generateDLIConfig configureClientLaunch --console=plain -q 2>&1 | grep -vE "JAVA_TOOL_OPTIONS|_JAVA_OPTIONS|warning|^$"
[ "${PIPESTATUS[0]}" -eq 0 ] || { echo "COMPILE FAILED"; exit 1; }
[ -f build/loom-cache/argFiles/runClientGameTest ] || { echo "run ./gradlew runClientGameTest once first"; exit 1; }
status=0
pids=()
for job in "$@"; do
	name=$(echo "$job" | tr '=,' '__')
	dir="$PWD/build/clients/$name"
	rm -rf "$dir" && mkdir -p "$dir" && echo "eula=true" > "$dir/eula.txt"
	player=Player0
	extra=()
	case "$job" in
		tests=guest) player=Player1; extra=(-Dfabric.client.gametest.disableNetworkSynchronizer) ;;
		tests=host) extra=(-Dfabric.client.gametest.disableNetworkSynchronizer) ;;
	esac
	(
		cd "$dir" && LP_NUM_THREADS=2 timeout "${CLIENT_TIMEOUT:-170}" xvfb-run -a -s "-screen 0 1024x768x24" java -Dalice."$job" "${extra[@]}" \
			-Dfabric.client.gametest -Dfabric.client.gametest.testModResourcesPath="$OLDPWD/src/gametest/resources" \
			-Dfabric.dli.config="$OLDPWD/.gradle/loom-cache/launch.cfg" -Dfabric.dli.env=client \
			-Dfabric.dli.main=net.fabricmc.loader.impl.launch.knot.KnotClient "@$OLDPWD/build/loom-cache/argFiles/runClientGameTest" \
			-Xmx2G net.fabricmc.devlaunchinjector.Main --username "$player" > "$dir.log" 2>&1
	) &
	pids+=("$!:$name")
done
for entry in "${pids[@]}"; do
	if wait "${entry%%:*}"; then echo "PASS ${entry#*:}"; else
		echo "FAIL ${entry#*:}"; status=1
		grep -E "AssertionError|Exception|Caused by|Mixin apply" "build/clients/${entry#*:}.log" | grep -vE "OpenAL|SignedJWT|Realms" | head -8
	fi
done
exit $status
