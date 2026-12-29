package dev.umbralight.client.gl;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.lwjgl.opengl.GL20C;

import dev.umbralight.client.shader.ShaderHooks;

/** A small program for passes that need features Blaze3D does not expose, such as depth-only targets. */
public final class ShaderProgram implements AutoCloseable {
	private static final Pattern IMPORT = Pattern.compile("(?m)^#moj_import <umbralight:([\\w.]+)>$");

	private final int id;

	/** @param vertex and @param fragment file names in {@code assets/umbralight/shaders/core} */
	public ShaderProgram(String vertex, String fragment) {
		int vertexShader = compile(GL20C.GL_VERTEX_SHADER, vertex);
		int fragmentShader = compile(GL20C.GL_FRAGMENT_SHADER, fragment);
		this.id = GL20C.glCreateProgram();
		GL20C.glAttachShader(this.id, vertexShader);
		GL20C.glAttachShader(this.id, fragmentShader);
		GL20C.glLinkProgram(this.id);
		GL20C.glDeleteShader(vertexShader);
		GL20C.glDeleteShader(fragmentShader);
		if (GL20C.glGetProgrami(this.id, GL20C.GL_LINK_STATUS) == 0) {
			String log = GL20C.glGetProgramInfoLog(this.id);
			GL20C.glDeleteProgram(this.id);
			throw new IllegalStateException("Could not link " + fragment + ": " + log);
		}
		ReservedBindings.attach(this.id);
	}

	private static int compile(int type, String name) {
		String source = ShaderHooks.loadResource("/assets/umbralight/shaders/core/" + name);
		source = IMPORT.matcher(source).replaceAll(match -> Matcher.quoteReplacement(ShaderHooks.loadInclude(match.group(1))));
		int shader = GL20C.glCreateShader(type);
		GL20C.glShaderSource(shader, source);
		GL20C.glCompileShader(shader);
		if (GL20C.glGetShaderi(shader, GL20C.GL_COMPILE_STATUS) == 0) {
			String log = GL20C.glGetShaderInfoLog(shader);
			GL20C.glDeleteShader(shader);
			throw new IllegalStateException("Could not compile " + name + ": " + log);
		}
		return shader;
	}

	public int id() {
		return this.id;
	}

	public int uniform(String name) {
		return GL20C.glGetUniformLocation(this.id, name);
	}

	@Override
	public void close() {
		GL20C.glDeleteProgram(this.id);
	}
}
